#!/usr/bin/env ruby
require 'fileutils'
require 'rbconfig'
require 'net/http'
root=File.realpath(File.join(__dir__,'..'));runtime=File.join(root,'.local-runtime');FileUtils.mkdir_p(runtime)
gem_store=File.join(runtime,'gem-home')
gems=ENV['D2I_JEKYLL_GEM_HOME'] || ENV['AXIS_JEKYLL_GEM_HOME'] || (File.read(gem_store).strip if File.file?(gem_store))
File.write(gem_store,gems) if gems
services=[['website',4002],['editor',4003]]
services.each do |name,port|
 begin
  response=Net::HTTP.new('127.0.0.1',port,nil).get(name=='editor'?'/api/state':'/')
  if response.code=='200'
   expected=name=='editor'?response.body.include?('Lab identity & page text'):(response.body.include?('D2I Lab') || response.body.include?('AXIS Lab'))
   abort "Port #{port} belongs to another service. Close that service first." unless expected
   puts "#{name.capitalize} is already running.";next
  end
 rescue Errno::ECONNREFUSED
 end
 env={};cmd=if name=='editor'
  [RbConfig.ruby,File.join(root,'local-admin/server.rb')]
 elsif gems&&File.file?(File.join(gems,'bin/jekyll'))
  env={'GEM_HOME'=>gems,'GEM_PATH'=>gems,'JEKYLL_NO_BUNDLER_REQUIRE'=>'true'}
  [RbConfig.ruby,File.join(gems,'bin/jekyll'),'serve','--host','127.0.0.1','--port','4002']
 else
  ['bundle','exec','jekyll','serve','--host','127.0.0.1','--port','4002']
 end
 pid=Process.spawn(env,*cmd,chdir:root,in:File::NULL,out:[File.join(runtime,name+'.log'),'a'],err:[:child,:out],pgroup:true)
 Process.detach(pid);File.write(File.join(runtime,name+'.pid'),pid.to_s)
 ready=false
 50.times do
  sleep 0.2
  begin
   response=Net::HTTP.new('127.0.0.1',port,nil).get(name=='editor'?'/api/state':'/')
   if response.code=='200';ready=true;break;end
  rescue Errno::ECONNREFUSED
  end
 end
 abort "#{name.capitalize} did not start. Check #{File.join(runtime,name+'.log')}. Run bundle install if Jekyll is missing." unless ready
 puts "#{name.capitalize} ready."
end
puts "D2I website: http://127.0.0.1:4002/\nD2I editor: http://127.0.0.1:4003/"
unless ARGV.include?('--no-open')
 system('open','http://127.0.0.1:4002/');system('open','http://127.0.0.1:4003/')
end
