# Shofar mic helper (build AU). Makes the Quest headset mic the Windows default input while the game is open, then puts the old default back.
# Started by the game's start-screen light through the shofar-mic: link (registered for this Windows user by "Install Shofar mic.cmd").
#   ShofarMic.ps1 shofar-mic:set   switch to the headset mic and watch the game; restore when the game closes
#   ShofarMic.ps1 restore          put the saved default back now
#   ShofarMic.ps1 list             print capture devices and the current defaults
# The game pings http://127.0.0.1:47321/ping every 3 s and sends /bye when its tab closes. 90 s with no ping also counts as closed.
# Log: %LOCALAPPDATA%\Shofar\mic-helper.log. The old default is kept in mic-before-shofar.txt beside it until it is put back.
param([string]$cmd = 'list')
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Shofar'; New-Item -ItemType Directory -Force -Path $dir | Out-Null
$saveFile = Join-Path $dir 'mic-before-shofar.txt'; $logFile = Join-Path $dir 'mic-helper.log'
function Log($m) { Add-Content -Path $logFile -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $m) }

Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices; using System.Collections.Generic;
namespace ShofarAudio {
  [StructLayout(LayoutKind.Sequential)] public struct PKEY { public Guid fmtid; public int pid; }
  [StructLayout(LayoutKind.Sequential)] public struct PROPVARIANT { public short vt; public short r1, r2, r3; public IntPtr p; public IntPtr p2; }
  [ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IPropertyStore { int GetCount(out int c); int GetAt(int i, out PKEY k); int GetValue(ref PKEY k, out PROPVARIANT v); int SetValue(ref PKEY k, ref PROPVARIANT v); int Commit(); }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice { int Activate(ref Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); int OpenPropertyStore(int access, out IPropertyStore ps); int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id); int GetState(out int s); }
  [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceCollection { int GetCount(out int c); int Item(int i, out IMMDevice d); }
  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator { int EnumAudioEndpoints(int flow, int mask, out IMMDeviceCollection c); int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice d); int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice d); int RegisterEndpointNotificationCallback(IntPtr c); int UnregisterEndpointNotificationCallback(IntPtr c); }
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator {}
  [ComImport, Guid("f8679f50-850a-41cf-9c72-430f290290c8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IPolicyConfig {
    int GetMixFormat([MarshalAs(UnmanagedType.LPWStr)] string d, IntPtr f); int GetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string d, int def, IntPtr f);
    int ResetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string d); int SetDeviceFormat([MarshalAs(UnmanagedType.LPWStr)] string d, IntPtr f, IntPtr m);
    int GetProcessingPeriod([MarshalAs(UnmanagedType.LPWStr)] string d, int def, IntPtr a, IntPtr b); int SetProcessingPeriod([MarshalAs(UnmanagedType.LPWStr)] string d, IntPtr a);
    int GetShareMode([MarshalAs(UnmanagedType.LPWStr)] string d, IntPtr m); int SetShareMode([MarshalAs(UnmanagedType.LPWStr)] string d, IntPtr m);
    int GetPropertyValue([MarshalAs(UnmanagedType.LPWStr)] string d, int fx, IntPtr k, IntPtr v); int SetPropertyValue([MarshalAs(UnmanagedType.LPWStr)] string d, int fx, IntPtr k, IntPtr v);
    int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string d, int role); int SetEndpointVisibility([MarshalAs(UnmanagedType.LPWStr)] string d, int vis); }
  [ComImport, Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")] class PolicyConfigClient {}
  public class Mic { public string Id; public string Name; }
  public static class Audio {
    const int CAPTURE = 1, ACTIVE = 1;
    static IMMDeviceEnumerator En() { return (IMMDeviceEnumerator)new MMDeviceEnumerator(); }
    static string Name(IMMDevice d) { IPropertyStore ps; d.OpenPropertyStore(0, out ps); PKEY k = new PKEY(); k.fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"); k.pid = 14;
      PROPVARIANT v; ps.GetValue(ref k, out v); return v.vt == 31 ? Marshal.PtrToStringUni(v.p) : ""; }
    public static List<Mic> Mics() { var r = new List<Mic>(); IMMDeviceCollection c; En().EnumAudioEndpoints(CAPTURE, ACTIVE, out c); int n; c.GetCount(out n);
      for (int i = 0; i < n; i++) { IMMDevice d; c.Item(i, out d); string id; d.GetId(out id); r.Add(new Mic { Id = id, Name = Name(d) }); } return r; }
    public static string DefaultId(int role) { IMMDevice d; int hr = En().GetDefaultAudioEndpoint(CAPTURE, role, out d); if (hr != 0 || d == null) return ""; string id; d.GetId(out id); return id; }
    public static void SetDefault(string id, int role) { var pc = (IPolicyConfig)new PolicyConfigClient(); int hr = pc.SetDefaultEndpoint(id, role); if (hr != 0) throw new Exception("SetDefaultEndpoint failed 0x" + hr.ToString("X")); }
  }
}
'@

function HeadsetMic { [ShofarAudio.Audio]::Mics() | Where-Object { $_.Name -match 'Oculus|Quest|Meta|Headset|Rift' -and $_.Name -notmatch 'Steam' } | Select-Object -First 1 }
function SetAll($id) { foreach ($role in 0, 1, 2) { [ShofarAudio.Audio]::SetDefault($id, $role) } }
function Restore {
  if (-not (Test-Path $saveFile)) { Log 'restore: nothing saved'; return }
  $ids = Get-Content $saveFile
  try { foreach ($role in 0, 1, 2) { if ($ids[$role]) { [ShofarAudio.Audio]::SetDefault($ids[$role], $role) } }; Log 'restored the default mic' } catch { Log ('restore failed: ' + $_) }
  Remove-Item $saveFile -ErrorAction SilentlyContinue }

switch -Regex ($cmd) {
  'list' { [ShofarAudio.Audio]::Mics() | Format-Table Name, Id -AutoSize; foreach ($role in 0, 1, 2) { "default role $role : " + [ShofarAudio.Audio]::DefaultId($role) }; break }
  'restore' { Restore; break }
  'set' {
    $hs = HeadsetMic
    if (-not $hs) { Log 'set: no headset mic found (is Link running?)'; break }
    if (-not (Test-Path $saveFile)) { $before = foreach ($role in 0, 1, 2) { [ShofarAudio.Audio]::DefaultId($role) }; Set-Content -Path $saveFile -Value $before }
    SetAll $hs.Id; Log ('set: default mic is now ' + $hs.Name)
    # One watcher at a time. A second click while it runs only re-applies the switch.
    $mutex = New-Object System.Threading.Mutex($false, 'Local\ShofarMicWatcher'); if (-not $mutex.WaitOne(0)) { break }
    $http = New-Object System.Net.HttpListener; $http.Prefixes.Add('http://127.0.0.1:47321/')
    try { $http.Start() } catch { Log ('watcher could not listen on 47321: ' + $_ + '; restoring in 4 hours'); Start-Sleep -Seconds 14400; Restore; break }
    # If the browser blocks the pings (some builds guard local addresses), fall back to window titles: done when no browser window
    # with "Shofar" in its title has been seen for 60 s.
    $last = Get-Date; $seen = Get-Date; $pinged = $false; $bye = $false
    function GameGone { if ($pinged) { return ((Get-Date) - $last).TotalSeconds -ge 90 }
      if (Get-Process msedge, chrome -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -match 'Shofar' }) { $script:seen = Get-Date }
      return ((Get-Date) - $script:seen).TotalSeconds -ge 60 }
    $task = $http.GetContextAsync()
    while (-not $bye -and -not (GameGone)) {
      if ($task.Wait(2000)) { $ctx = $task.Result; $last = Get-Date; $pinged = $true; if ($ctx.Request.Url.AbsolutePath -eq '/bye') { $bye = $true }
        $ctx.Response.AddHeader('Access-Control-Allow-Origin', '*'); $ctx.Response.AddHeader('Access-Control-Allow-Private-Network', 'true'); $ctx.Response.StatusCode = 204; $ctx.Response.Close()
        if (-not $bye) { $task = $http.GetContextAsync() } }
    }
    Log ($(if ($bye) { 'game said goodbye' } elseif ($pinged) { 'no ping for 90 s' } else { 'no Shofar window for 60 s' }))
    $http.Stop(); Restore; $mutex.ReleaseMutex(); break }
}
