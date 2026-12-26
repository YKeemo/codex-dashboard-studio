using System;
using System.Diagnostics;
using System.IO;
using System.Management;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace CodexDashboardLauncher
{
    internal static class Program
    {
        private static readonly IntPtr HwndTop = IntPtr.Zero;
        private static readonly IntPtr HwndTopMost = new IntPtr(-1);
        private static readonly IntPtr HwndNotTopMost = new IntPtr(-2);
        private const uint SwpNoSize = 0x0001;
        private const uint SwpNoMove = 0x0002;
        private const uint SwpShowWindow = 0x0040;
        private const int SwRestore = 9;
        private const int AsfwAny = -1;

        [DllImport("user32.dll")]
        private static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        private static extern bool SetWindowPos(
            IntPtr hWnd, IntPtr hWndInsertAfter, int x, int y, int cx, int cy, uint flags);

        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool BringWindowToTop(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool AllowSetForegroundWindow(int processId);

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

        [DllImport("user32.dll")]
        private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool attach);

        [DllImport("user32.dll")]
        private static extern IntPtr SetFocus(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern void SwitchToThisWindow(IntPtr hWnd, bool altTab);

        [DllImport("kernel32.dll")]
        private static extern uint GetCurrentThreadId();

        [STAThread]
        private static void Main()
        {
            try
            {
                AllowSetForegroundWindow(AsfwAny);
                var existingWindow = FindDashboardCodexWindow();
                if (existingWindow != IntPtr.Zero)
                    ActivateWindow(existingWindow);

                var root = AppDomain.CurrentDomain.BaseDirectory;
                var powershell = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.Windows),
                    @"System32\WindowsPowerShell\v1.0\powershell.exe");
                var manager = Path.Combine(root, "manage.ps1");
                if (!File.Exists(manager))
                    throw new FileNotFoundException("Codex Dashboard manage.ps1 was not found.", manager);

                var info = new ProcessStartInfo
                {
                    FileName = powershell,
                    Arguments = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy RemoteSigned " +
                        "-File \"" + manager + "\" Launch",
                    WorkingDirectory = root,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                };
                Process.Start(info);

                if (existingWindow == IntPtr.Zero)
                {
                    for (var attempt = 0; attempt < 60; attempt++)
                    {
                        Thread.Sleep(750);
                        var launchedWindow = FindDashboardCodexWindow();
                        if (launchedWindow != IntPtr.Zero)
                        {
                            ActivateWindow(launchedWindow);
                            break;
                        }
                    }
                }
            }
            catch (Exception error)
            {
                try
                {
                    var data = Path.Combine(
                        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                        "CodexUsageDashboard");
                    Directory.CreateDirectory(data);
                    File.AppendAllText(
                        Path.Combine(data, "launcher.log"),
                        DateTimeOffset.Now.ToString("o") + " " + error + Environment.NewLine);
                }
                catch {}
                MessageBox.Show(
                    "Codex Dashboard could not start.\n\n" + error.Message,
                    "Codex Dashboard",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
            }
        }

        private static IntPtr FindDashboardCodexWindow()
        {
            try
            {
                using (var searcher = new ManagementObjectSearcher(
                    "SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = 'ChatGPT.exe'"))
                using (var results = searcher.Get())
                {
                    foreach (ManagementObject item in results)
                    {
                        var command = item["CommandLine"] as string;
                        if (String.IsNullOrEmpty(command) ||
                            command.IndexOf(@"CodexUsageDashboard\codex-profile",
                                StringComparison.OrdinalIgnoreCase) < 0 ||
                            command.IndexOf("--type=", StringComparison.OrdinalIgnoreCase) >= 0)
                            continue;
                        var processId = Convert.ToInt32(item["ProcessId"]);
                        try
                        {
                            using (var process = Process.GetProcessById(processId))
                            {
                                if (process.MainWindowHandle != IntPtr.Zero)
                                    return process.MainWindowHandle;
                            }
                        }
                        catch {}
                    }
                }
            }
            catch {}
            return IntPtr.Zero;
        }

        private static void ActivateWindow(IntPtr window)
        {
            uint ignored;
            var currentThread = GetCurrentThreadId();
            var foregroundThread = GetWindowThreadProcessId(GetForegroundWindow(), out ignored);
            var targetThread = GetWindowThreadProcessId(window, out ignored);
            var foregroundAttached = foregroundThread != 0 && foregroundThread != currentThread &&
                AttachThreadInput(currentThread, foregroundThread, true);
            var targetAttached = targetThread != 0 && targetThread != currentThread &&
                AttachThreadInput(currentThread, targetThread, true);
            try
            {
                ShowWindowAsync(window, SwRestore);
                SetWindowPos(window, HwndTopMost, 0, 0, 0, 0, SwpNoMove | SwpNoSize | SwpShowWindow);
                SetWindowPos(window, HwndNotTopMost, 0, 0, 0, 0, SwpNoMove | SwpNoSize | SwpShowWindow);
                SetWindowPos(window, HwndTop, 0, 0, 0, 0, SwpNoMove | SwpNoSize | SwpShowWindow);
                BringWindowToTop(window);
                SwitchToThisWindow(window, true);
                SetForegroundWindow(window);
                SetFocus(window);
            }
            finally
            {
                if (targetAttached) AttachThreadInput(currentThread, targetThread, false);
                if (foregroundAttached) AttachThreadInput(currentThread, foregroundThread, false);
            }
        }
    }
}
