#!/usr/bin/env ruby
require 'webrick'
require 'json'
require 'digest'
require 'securerandom'
require 'tempfile'
require 'fileutils'
require 'uri'
class D2IEditor
  ROOT=File.realpath(File.join(__dir__,'..'))
  SCHEMA=JSON.parse(File.read(File.join(__dir__,'schema.json')))
  class Invalid < StandardError; end
  def initialize
    @token=SecureRandom.hex(32);@mutex=Mutex.new
  end
  def path(key)
    raise Invalid,'Unknown section.' unless SCHEMA.key?(key)
    File.join(ROOT,'_data',key+'.json')
  end
  def data
    SCHEMA.keys.to_h{|k|[k,JSON.parse(File.read(path(k)))]}
  end
  def revision
    Digest::SHA256.hexdigest(SCHEMA.keys.map{|k|File.binread(path(k))}.join("\0"))
  end
  def atomic(target,content)
    if File.exist?(target)
      backup=File.join(ROOT,'.local-admin-backups');FileUtils.mkdir_p(backup)
      FileUtils.cp(target,File.join(backup,Time.now.utc.strftime('%Y%m%dT%H%M%S')+'-'+SecureRandom.hex(4)+'-'+File.basename(target)))
    end
    Tempfile.create(['.d2i-','.tmp'],File.dirname(target)) do |f|
      f.write(content);f.flush;f.fsync;File.rename(f.path,target)
    end
  end
  def image_path(value)
    return '' if value==''
    raise Invalid,'Choose an image uploaded inside assets.' unless value.start_with?('assets/')
    target=File.expand_path(value,ROOT)
    raise Invalid,'Choose an existing image inside assets.' unless File.file?(target)&&File.realpath(target).start_with?(File.join(ROOT,'assets')+'/')&&%w[.jpg .jpeg .png .gif .webp .svg].include?(File.extname(target).downcase)
    value
  end
  def document_path(value)
    return '' if value==''
    target=File.expand_path(value,ROOT)
    raise Invalid,'Choose a PDF uploaded inside assets.' unless value.start_with?('assets/')&&File.file?(target)&&File.realpath(target).start_with?(File.join(ROOT,'assets')+'/')&&File.extname(target).downcase=='.pdf'
    value
  end
  def appearance_palette(color)
    raise Invalid, 'Enter a six-digit hex code, such as #4d1979.' unless color.is_a?(String) && color.match?(/\A#[0-9a-f]{6}\z/i)
    color = color.downcase
    rgb = color.delete_prefix('#').scan(/../).map { |channel| channel.to_i(16) }
    luminance = lambda do |channels|
      channels.map { |n| n / 255.0 }.map { |n| n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4 }.zip([0.2126, 0.7152, 0.0722]).sum { |n, weight| n * weight }
    end
    light = rgb
    (0..20).each do |step|
      light = rgb.map { |n| (n * (1 - step / 20.0)).round }
      break if (0.9536 + 0.05) / (luminance.call(light) + 0.05) >= 4.5
    end
    dark = rgb
    (0..20).each do |step|
      dark = rgb.map { |n| (n + (255 - n) * step / 20.0).round }
      break if (luminance.call(dark) + 0.05) / (0.0108 + 0.05) >= 4.5
    end
    hex = lambda { |channels| '#' + channels.map { |n| format('%02x', n) }.join }
    { 'accent' => color, 'light_accent' => hex.call(light), 'dark_accent' => hex.call(dark) }
  end
  def save(payload)
    raise Invalid,'Content changed since this form opened. Reload before saving.' unless payload['revision']==revision
    key=payload['section'];schema=SCHEMA.fetch(key){raise Invalid,'Unknown section.'};records=data.fetch(key);index=payload['index'];input=payload['record']
    raise Invalid,'Invalid record.' unless input.is_a?(Hash)
    if schema['single']
      old=records
    elsif index.nil?
      raise Invalid,'This section only supports editing existing entries.' if schema['can_add']==false
      old={}
    else
      raise Invalid,'Entry not found.' unless index.is_a?(Integer)&&index>=0&&index<records.length
      old=records[index]
    end
    allowed=schema['fields'].map{|f|f['key']};raise Invalid,'Unexpected form field.' unless (input.keys-allowed).empty?
    value=old.dup
    schema['fields'].each do |field|
      name=field['key'];v=input[name];type=field['type']
      if type=='checkbox'
        raise Invalid,'Invalid checkbox.' unless [true,false].include?(v)
      elsif type=='photos'
        raise Invalid,'Choose up to 100 event photos.' unless v.is_a?(Array)&&v.length<=100
        v=v.map do |photo|
          raise Invalid,'Invalid photo entry.' unless photo.is_a?(Hash)
          src=photo['src'];alt=photo['alt'];caption=photo.fetch('caption','')
          raise Invalid,'Each photo needs an uploaded image and an image description.' unless src.is_a?(String)&&!src.empty?&&alt.is_a?(String)&&!alt.strip.empty?&&alt.length<=1500
          raise Invalid,'Photo caption is too long.' unless caption.is_a?(String)&&caption.length<=5000
          {'src'=>image_path(src),'alt'=>alt.strip,'caption'=>caption.strip}
        end
      elsif %w[lines paragraphs publications].include?(type)
        raise Invalid,'Invalid list.' unless v.is_a?(Array)&&v.length<=200&&v.all?{|i|i.is_a?(String)&&i.length<15000}
        if type=='publications'
          raise Invalid,'Choose existing publications.' unless (v-data['publications'].map{|p|p['id']}).empty?
        end
      elsif type=='number'
        raise Invalid,'Enter a valid year.' unless v.is_a?(Integer)&&v.between?(1900,2200)
      else
        raise Invalid,'Enter text for '+field['label'] unless v.is_a?(String)&&v.length<=30000
        v=v.strip
        raise Invalid,'Please enter '+field['label'] if field['required']&&v.empty?
        raise Invalid,'Choose a listed option.' if type=='select'&&!field['options'].include?(v)
        image_path(v) if type=='image'
        document_path(v) if type=='document'
        if (name.end_with?('_url')||name=='url')&&!v.empty?
          uri=URI.parse(v);raise Invalid,'Use an http or https URL.' unless %w[http https].include?(uri.scheme)&&uri.host
        end
      end
      value[name]=v
    end
    value=appearance_palette(value['accent']) if key=='appearance'
    if key=='publications'
      raise Invalid,'Use a stable ID with letters, numbers and hyphens.' unless value['id'].match?(/\A[a-z0-9][a-z0-9-]*\z/)
      raise Invalid,'Publication ID already exists.' if records.each_with_index.any?{|r,i|i!=index&&r['id']==value['id']}
      if old['id']&&old['id']!=value['id']
        raise Invalid,'Keep the stable ID unchanged so related research links continue working.'
      end
    end
    if schema['single'];records=value
    elsif index.nil?;records.unshift(value)
    else;records[index]=value
    end
    atomic(path(key),JSON.pretty_generate(records)+"\n")
  end
  def respond(res,value,status=200)
    res.status=status;res['Content-Type']='application/json';res.body=JSON.generate(value)
  end
  def handle(req,res)
    res['Cache-Control']='no-store';res['X-Content-Type-Options']='nosniff';res['X-Frame-Options']='DENY'
    raise Invalid,'Local connections only.' unless ['127.0.0.1','localhost'].include?(req.host)
    if req.request_method=='GET'&&req.path=='/api/state'
      respond(res,{data:data,schema:SCHEMA,revision:revision,token:@token});return
    elsif req.request_method=='POST'
      raise Invalid,'Request did not come from this editor.' unless req['X-Editor-Token']==@token
      origin=req['Origin'];raise Invalid,'Invalid request origin.' if origin&&!['http://127.0.0.1:4003','http://localhost:4003'].include?(origin)
      @mutex.synchronize do
        if req.path=='/api/save'
          raise Invalid,'Save request is too large.' if req.body.to_s.bytesize>2*1024*1024
          save(JSON.parse(req.body.to_s));respond(res,{data:data,revision:revision})
        elsif req.path=='/api/reorder'
          raise Invalid,'Reorder request is too large.' if req.body.to_s.bytesize>4096
          payload=JSON.parse(req.body.to_s)
          raise Invalid,'Content changed. Reload before reordering.' unless payload['revision']==revision
          raise Invalid,'Reordering is available for Software & Data.' unless payload['section']=='products'
          records=data.fetch('products');index=payload['index'];target=payload['to']
          raise Invalid,'Invalid position.' unless [index,target].all?{|i|i.is_a?(Integer)&&i>=0&&i<records.length}&&(index-target).abs==1
          records[index],records[target]=records[target],records[index]
          atomic(path('products'),JSON.pretty_generate(records)+"\n")
          respond(res,{data:data,revision:revision})
        elsif req.path=='/api/upload'
          bytes=req.body.to_s;raise Invalid,'Choose an image or PDF below 20 MB.' if bytes.empty?||bytes.bytesize>20*1024*1024
          ext=case
          when bytes.start_with?('%PDF-');'.pdf'
          when bytes.b.start_with?("\x89PNG\r\n\x1a\n".b);'.png'
          when bytes.b.start_with?("\xff\xd8\xff".b);'.jpg'
          when bytes.start_with?('GIF87a','GIF89a');'.gif'
          when bytes.start_with?('RIFF')&&bytes[8,4]=='WEBP';'.webp'
          else;raise Invalid,'Use a JPEG, PNG, GIF, WebP image or PDF.'
          end
          dir=File.join(ROOT,'assets','uploads');FileUtils.mkdir_p(dir)
          name='d2i-'+Digest::SHA256.hexdigest(bytes)[0,16]+ext
          File.binwrite(File.join(dir,name),bytes) unless File.exist?(File.join(dir,name))
          respond(res,{path:'assets/uploads/'+name})
        else;respond(res,{error:'Not found'},404)
        end
      end
      return
    elsif req.request_method=='GET'
      files={'/'=>'index.html','/app.js'=>'app.js','/style.css'=>'style.css'};file=files[req.path]
      if file
        res['Content-Type']={'index.html'=>'text/html; charset=utf-8','app.js'=>'text/javascript','style.css'=>'text/css'}[file];res.body=File.read(File.join(__dir__,file));return
      elsif req.path.start_with?('/assets/')
        target=File.expand_path(req.path.sub(/\A\//,''),ROOT)
        if File.file?(target)&&File.realpath(target).start_with?(File.join(ROOT,'assets')+'/')
          res['Content-Type']={'.mjs'=>'text/javascript','.js'=>'text/javascript','.wasm'=>'application/wasm'}.fetch(File.extname(target),WEBrick::HTTPUtils.mime_type(target,WEBrick::HTTPUtils::DefaultMimeTypes));res.body=File.binread(target);return
        end
      end
    end
    respond(res,{error:'Not found'},404)
  rescue Invalid,JSON::ParserError,URI::InvalidURIError=>e
    respond(res,{error:e.message},400)
  rescue StandardError=>e
    warn e.full_message;respond(res,{error:'Could not save. Existing files were preserved.'},500)
  end
end
if $PROGRAM_NAME==__FILE__
 editor=D2IEditor.new;server=WEBrick::HTTPServer.new(Port:4003,BindAddress:'127.0.0.1',AccessLog:[],Logger:WEBrick::Log.new($stderr,WEBrick::Log::WARN));server.mount_proc('/'){|q,s|editor.handle(q,s)};trap('INT'){server.shutdown};trap('TERM'){server.shutdown};puts 'D2I editor: http://127.0.0.1:4003/';$stdout.flush;server.start
end
