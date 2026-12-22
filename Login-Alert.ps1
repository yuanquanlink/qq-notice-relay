param([switch]$Test)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$root=$PSScriptRoot
$form=New-Object Windows.Forms.Form
$form.Text='QQ 转发助手：状态提醒'
$form.Width=510;$form.Height=610;$form.StartPosition='CenterScreen';$form.TopMost=$true
$label=New-Object Windows.Forms.Label
$label.SetBounds(20,15,455,75)
$pic=New-Object Windows.Forms.PictureBox
$pic.SetBounds(65,95,360,360);$pic.SizeMode='Zoom'
$btn=New-Object Windows.Forms.Button
$btn.SetBounds(70,475,350,38);$btn.Text='打开本机 NapCat 登录页面'
$btn.Add_Click({Start-Process 'http://127.0.0.1:6099/webui/'})
$stamp=New-Object Windows.Forms.Label
$stamp.SetBounds(30,525,440,35)
$form.Controls.AddRange(@($label,$pic,$btn,$stamp))
$tray=New-Object Windows.Forms.NotifyIcon
$tray.Icon=[Drawing.SystemIcons]::Warning;$tray.Visible=$true;$tray.Text='QQ 转发助手'
$tray.BalloonTipTitle='QQ 转发助手需要处理'
$tray.BalloonTipText=if($Test){'这是通知测试，不会退出 QQ 或发送消息。'}else{'请查看状态和二维码窗口；双击托盘图标可重新打开。'}
$tray.Add_DoubleClick({$form.Show();$form.Activate()})
$tray.ShowBalloonTip(15000)
$timer=New-Object Windows.Forms.Timer;$timer.Interval=3000
$script:last=''
$timer.Add_Tick({
 try{
  $state=(Get-Content (Join-Path $root 'logs\supervisor-status.json') -Raw | ConvertFrom-Json).state
  if(!$Test -and $state -in @('online','disabled')){[Windows.Forms.Application]::Exit();return}
  $label.Text=if($Test){'这是测试通知，不会退出 QQ 或发送消息。二维码仅展示窗口效果，请勿为本次测试扫码。'}elseif($state -eq 'delivery-review-required'){'存在投递结果待核实的消息，已停止自动重发。此情况不需要扫码，请联系维护者检查 delivery.json。'}elseif($state -eq 'onebot-unavailable'){'QQ 已登录，但消息接口尚未就绪。请打开 NapCat 检查 OneBot 网络配置，此情况通常不需要重新扫码。'}elseif($state -eq 'status-unavailable'){'暂时无法确认 QQ 登录状态。请打开 NapCat 检查；下方二维码可能已过期。'}else{'QQ 转发已暂停：请用手机 QQ 扫描下方最新二维码并确认登录。二维码失效时请打开 NapCat 刷新。'}
  $pic.Visible=$Test -or $state -in @('login-required','initializing','status-unavailable')
  $qr=Join-Path $root 'napcat\NapCat.52230.Shell\versions\9.9.33-52230\resources\app\napcat\cache\qrcode.png'
  $f=Get-Item -LiteralPath $qr -ErrorAction Stop
  if($script:last -ne $f.LastWriteTimeUtc.Ticks){
   $stream=[IO.MemoryStream]::new([IO.File]::ReadAllBytes($qr))
   $img=[Drawing.Image]::FromStream($stream)
   $copy=[Drawing.Bitmap]::new($img);$img.Dispose();$stream.Dispose()
   $old=$pic.Image;$pic.Image=$copy;if($old){$old.Dispose()}
   $script:last=$f.LastWriteTimeUtc.Ticks
   $stamp.Text='二维码更新时间：'+$f.LastWriteTime.ToString('HH:mm:ss')+'；以 NapCat 当前页面为准'
  }
 }catch{$stamp.Text='二维码尚未生成，请打开 NapCat 登录页面。'}
})
$form.Add_FormClosing({param($sender,$e) if(!$Test -and $e.CloseReason -eq 'UserClosing'){$e.Cancel=$true;$form.Hide()}})
$timer.Start()
[Windows.Forms.Application]::Run($form)
$timer.Dispose();$tray.Dispose()
