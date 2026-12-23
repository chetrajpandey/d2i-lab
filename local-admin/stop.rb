#!/usr/bin/env ruby
root=File.realpath(File.join(__dir__,'..'))
%w[website editor].each do |name|
 file=File.join(root,'.local-runtime',name+'.pid');next unless File.file?(file)
 pid=Integer(File.read(file).strip)
 cmd=IO.popen(['ps','-p',pid.to_s,'-o','command='], &:read)
 cwd=IO.popen(['lsof','-a','-p',pid.to_s,'-d','cwd','-Fn'], &:read)
 if !cmd.empty?&&cwd.lines.any?{|line|line.strip=='n'+root}&&(cmd.include?('jekyll')||cmd.include?(File.join(root,'local-admin/server.rb')))
  Process.kill('TERM',pid);puts "D2I #{name} stopped."
 else
  puts "D2I #{name} is not running, or its process ID has changed."
 end
rescue Errno::ESRCH,ArgumentError
 puts "D2I #{name} is already stopped."
end
