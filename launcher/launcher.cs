// "OpenUI Park.exe": a double-click way to start the game with the advisor. It checks what is needed, then runs play.js without a console window.
// Rebuild it with: npm run launcher
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;

[assembly: AssemblyTitle("OpenUI Park")]
[assembly: AssemblyProduct("OpenUI Park")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Launcher
{
    const string NAME = "OpenUI Park";
    const int PORT = 11811;
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string EnvFile = Path.Combine(Root, ".env");

    [STAThread]
    static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        try { return Start(args.Contains("--park")); }
        catch (Exception e) { return Stop("Something went wrong while starting:\n\n" + e.Message); }
    }

    // straightToPark: skip the title screen and open the failing park, for a shortcut with --park behind it
    static int Start(bool straightToPark)
    {
        if (!File.Exists(Path.Combine(Root, "play.js"))) return Stop("Keep this file inside the openui-rct2 folder. To start from somewhere else, make a shortcut to it.");
        if (IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners().Any(p => p.Port == PORT)) return Stop("The game is already running. Close that one first.");

        string node = FindNode();
        if (node == null) return Stop("Node.js 22 or newer is needed. Install it from https://nodejs.org, then start this again.");
        string game = FindGame();
        if (game == null) return 1;
        if (!AiReady()) return 1;

        string path = Path.GetDirectoryName(node) + ";" + Environment.GetEnvironmentVariable("PATH");
        if (!File.Exists(Path.Combine(Root, "node_modules", "esbuild", "package.json")))
        {
            // the first start needs the internet and takes a moment, so this one is visible
            var install = new ProcessStartInfo("cmd.exe", "/c title Setting up OpenUI Park && npm install --no-fund --no-audit") { WorkingDirectory = Root, UseShellExecute = false };
            install.EnvironmentVariables["PATH"] = path;
            using (var p = Process.Start(install)) { p.WaitForExit(); if (p.ExitCode != 0) return Stop("Setting up did not finish. Check your internet connection and try again."); }
        }

        string said;
        if (Run("cmd.exe", "/c npm run build --silent", path, game, out said) != 0) return Stop("The plugin could not be built:\n\n" + said);
        if (Run(node, straightToPark ? "play.js" : "play.js --menu", path, game, out said) != 0) return Stop("The game could not start:\n\n" + said);
        return 0;
    }

    static int Run(string file, string args, string path, string game, out string said)
    {
        var info = new ProcessStartInfo(file, args) { WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardErrorEncoding = Encoding.UTF8 };
        info.EnvironmentVariables["PATH"] = path;
        info.EnvironmentVariables["OPENRCT2"] = game;
        var text = new StringBuilder();
        using (var p = new Process { StartInfo = info })
        {
            p.OutputDataReceived += (s, e) => { };
            p.ErrorDataReceived += (s, e) =>
            {
                if (e.Data == null) return;
                lock (text) text.AppendLine(e.Data);
                if (e.Data.StartsWith("The AI server stopped")) MessageBox.Show(e.Data + "\n\nThe game still works, but the advisor is asleep.", NAME, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            };
            p.Start(); p.BeginOutputReadLine(); p.BeginErrorReadLine(); p.WaitForExit();
            lock (text) said = text.ToString().Trim();
            return p.ExitCode;
        }
    }

    static string FindNode()
    {
        var folders = (Environment.GetEnvironmentVariable("PATH") ?? "").Split(';').Concat(new[] { Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs") });
        foreach (string folder in folders)
        {
            string file;
            try { file = Path.Combine(folder.Trim().Trim('"'), "node.exe"); } catch (ArgumentException) { continue; }
            if (folder.Trim().Length == 0 || !File.Exists(file)) continue;
            if (FileVersionInfo.GetVersionInfo(file).FileMajorPart >= 22) return file;
        }
        return null;
    }

    static string FindGame()
    {
        string usual = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "OpenRCT2", "openrct2.com");
        foreach (string file in new[] { Environment.GetEnvironmentVariable("OPENRCT2"), Setting("OPENRCT2"), usual }) if (!string.IsNullOrEmpty(file) && File.Exists(file)) return file;

        if (MessageBox.Show("OpenRCT2 was not found in its usual place.\n\nChoose OK to point to openrct2.exe. If you do not have it yet, get it from https://openrct2.io first.", NAME, MessageBoxButtons.OKCancel, MessageBoxIcon.Information) != DialogResult.OK) return null;
        using (var pick = new OpenFileDialog { Title = "Where is openrct2.exe?", Filter = "OpenRCT2|openrct2.exe;openrct2.com" })
        {
            if (pick.ShowDialog() != DialogResult.OK) return null;
            string com = Path.ChangeExtension(pick.FileName, ".com"), game = File.Exists(com) ? com : pick.FileName;
            SetSettings("OPENRCT2", game);
            return game;
        }
    }

    // ---- .env, the same file the AI server reads
    static string Setting(string name)
    {
        if (!File.Exists(EnvFile)) return null;
        var m = Regex.Match(File.ReadAllText(EnvFile), @"^[ \t]*" + name + @"[ \t]*=[ \t]*([^\r\n]+?)[ \t]*\r?$", RegexOptions.Multiline);
        return m.Success ? m.Groups[1].Value.Trim('"', '\'') : null;
    }

    // Changes settings in .env and leaves every other line as it is.
    static void SetSettings(params string[] pairs)
    {
        string text = File.Exists(EnvFile) ? File.ReadAllText(EnvFile) : "";
        for (int i = 0; i < pairs.Length; i += 2)
        {
            string line = pairs[i] + "=" + pairs[i + 1];
            var at = new Regex(@"^[ \t]*" + pairs[i] + @"[ \t]*=[^\r\n]*", RegexOptions.Multiline);
            if (at.IsMatch(text)) text = at.Replace(text, m => line);
            else text += (text.Length > 0 && !text.EndsWith("\n") ? "\r\n" : "") + line + "\r\n";
        }
        File.WriteAllText(EnvFile, text);
    }

    // ---- without a working AI key the advisor is useless, so this is settled before the game starts
    enum Answer { Yes, No, Unreachable }

    // Asks the AI service for its list of models. That is free, and it refuses a key that does not work.
    static Answer Accepted(string key)
    {
        bool anthropic = key.StartsWith("sk-ant-");
        try
        {
            ServicePointManager.SecurityProtocol |= (SecurityProtocolType)3072; // TLS 1.2
            var ask = (HttpWebRequest)WebRequest.Create(anthropic ? "https://api.anthropic.com/v1/models" : "https://api.thesys.dev/v1/models");
            ask.Timeout = 15000;
            if (anthropic) { ask.Headers["x-api-key"] = key; ask.Headers["anthropic-version"] = "2023-06-01"; } else ask.Headers["Authorization"] = "Bearer " + key;
            using (ask.GetResponse()) return Answer.Yes;
        }
        catch (WebException e)
        {
            var reply = e.Response as HttpWebResponse;
            if (reply == null) return Answer.Unreachable;
            return reply.StatusCode == HttpStatusCode.Unauthorized || reply.StatusCode == HttpStatusCode.Forbidden ? Answer.No : Answer.Yes; // busy or broken on their side: not the key's fault
        }
    }

    static bool AiReady()
    {
        if (!string.IsNullOrEmpty(Setting("LLM_BASE_URL"))) return true; // somebody's own AI server: nothing we can check
        var names = new[] { "ANTHROPIC_API_KEY", "THESYS_API_KEY", "LLM_API_KEY" }.Where(n => !string.IsNullOrEmpty(Setting(n))).ToArray();
        if (names.Length == 0) return AskForKey("", names);
        var answers = names.Select(n => Accepted(Setting(n))).ToArray();
        if (answers.Contains(Answer.Yes)) return true;
        if (answers.Contains(Answer.Unreachable)) return MessageBox.Show("The AI can't be reached. Check your internet connection.\n\nStart the game anyway? The advisor will not answer until the connection is back.", NAME, MessageBoxButtons.OKCancel, MessageBoxIcon.Warning) == DialogResult.OK;
        return AskForKey("The saved AI key is not accepted any more. Paste a new one.", names);
    }

    static bool AskForKey(string problem, string[] refused)
    {
        using (var form = new Form { Text = NAME, ClientSize = new Size(430, 200), FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, StartPosition = FormStartPosition.CenterScreen, Font = SystemFonts.MessageBoxFont, Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath) })
        {
            var text = new Label { Left = 16, Top = 14, Width = 400, Height = 40, Text = "The park advisor needs an AI key. Paste a Thesys or an Anthropic key.\nIt is only saved on this PC, in the file .env." };
            var thesys = new LinkLabel { Left = 16, Top = 60, Width = 170, Text = "Get a Thesys key" };
            var anthropic = new LinkLabel { Left = 200, Top = 60, Width = 200, Text = "Get an Anthropic key" };
            thesys.LinkClicked += (s, e) => Process.Start("https://console.thesys.dev/keys");
            anthropic.LinkClicked += (s, e) => Process.Start("https://platform.claude.com");
            var box = new TextBox { Left = 16, Top = 90, Width = 398, UseSystemPasswordChar = true, AccessibleName = "AI key" };
            var note = new Label { Left = 16, Top = 120, Width = 400, Height = 34, ForeColor = Color.Firebrick, Text = problem };
            var ok = new Button { Left = 238, Top = 160, Width = 84, Height = 28, Text = "Play", Enabled = false };
            var cancel = new Button { Left = 330, Top = 160, Width = 84, Height = 28, Text = "Cancel", DialogResult = DialogResult.Cancel };
            box.TextChanged += (s, e) => ok.Enabled = Regex.IsMatch(box.Text.Trim(), @"^\S{8,}$");
            ok.Click += (s, e) =>
            {
                ok.Enabled = false; note.Text = "Checking the key..."; form.UseWaitCursor = true; form.Refresh();
                var answer = Accepted(box.Text.Trim());
                form.UseWaitCursor = false; ok.Enabled = true;
                if (answer == Answer.Yes) form.DialogResult = DialogResult.OK;
                else note.Text = answer == Answer.No ? "That key was not accepted. Check that you copied all of it." : "The AI can't be reached. Check your internet connection and try again.";
            };
            form.Controls.AddRange(new Control[] { text, thesys, anthropic, box, note, ok, cancel });
            form.AcceptButton = ok; form.CancelButton = cancel; form.ActiveControl = box;
            if (form.ShowDialog() != DialogResult.OK) return false;
            string key = box.Text.Trim(), mine = key.StartsWith("sk-ant-") ? "ANTHROPIC_API_KEY" : "THESYS_API_KEY";
            foreach (string n in refused) if (n != mine) SetSettings(n, ""); // or the server would keep trying it first
            SetSettings(mine, key);
            if (mine == "ANTHROPIC_API_KEY")
            {
                if (string.IsNullOrEmpty(Setting("CLAUDE_MODEL"))) SetSettings("CLAUDE_MODEL", "claude-haiku-5-5");
                if (string.IsNullOrEmpty(Setting("CLAUDE_DAILY_LIMIT"))) SetSettings("CLAUDE_DAILY_LIMIT", "0.5");
            }
            return true;
        }
    }

    static int Stop(string why) { MessageBox.Show(why, NAME, MessageBoxButtons.OK, MessageBoxIcon.Warning); return 1; }
}
