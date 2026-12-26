// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 게임 폴더를 이 컴퓨터 안에서만 보여 주는 작은 서버. 저장 파일도 여기서 읽고 쓴다
// start.ps1이 게임을 켤 때마다 이 글을 그대로 읽어 돌린다. 윈도우에 들어 있는 옛 컴파일러를 쓰므로 C# 5까지만 쓸 수 있다
// 하는 일은 serve.mjs와 같다. 한쪽을 고치면 다른 쪽도 고친다(test/server.test.mjs가 둘에게 같은 것을 물어 견준다)
using System; using System.Collections.Generic; using System.IO; using System.Net; using System.Net.Sockets; using System.Text; using System.Text.RegularExpressions; using System.Threading;

public class YeoljinServer {
  static readonly Dictionary<string, string> Mime = new Dictionary<string, string> {
    { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".mjs", "text/javascript; charset=utf-8" }, { ".css", "text/css; charset=utf-8" }, { ".json", "application/json; charset=utf-8" }, { ".md", "text/plain; charset=utf-8" },
    { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".webp", "image/webp" }, { ".svg", "image/svg+xml" }, { ".ico", "image/x-icon" }, { ".woff2", "font/woff2" }, { ".ogg", "audio/ogg" }, { ".mp3", "audio/mpeg" }, { ".wav", "audio/wav" }, { ".bin", "application/octet-stream" } };
  static readonly Dictionary<int, string> Words = new Dictionary<int, string> { { 200, "OK" }, { 204, "No Content" }, { 304, "Not Modified" }, { 400, "Bad Request" }, { 403, "Forbidden" }, { 404, "Not Found" }, { 405, "Method Not Allowed" }, { 500, "Internal Server Error" } };
  static readonly DateTime Epoch = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);
  readonly string root, saves; readonly TcpListener door; readonly object pen = new object(); int live; long quiet;
  public readonly int Port;
  public bool Seen;                                                        // 게임 창이 한 번이라도 이어졌나
  public int Live { get { return live; } }                                 // 열려 있는 게임 창의 수
  public double Quiet { get { return (DateTime.UtcNow.Ticks - Interlocked.Read(ref quiet)) / 1e7; } }   // 창이 모두 닫힌 뒤 지난 초

  YeoljinServer(string root, string saves, TcpListener door) {
    this.root = root; this.saves = saves; this.door = door; Port = ((IPEndPoint)door.LocalEndpoint).Port;
    Go(delegate { for (;;) { TcpClient c = door.AcceptTcpClient(); Go(delegate { Talk(c); }); } });
  }
  static void Go(Action f) { Thread t = new Thread(delegate() { try { f(); } catch { /* 창이 닫혀 끊긴 것. 한 요청이 잘못되어도 서버는 계속 켜져 있어야 한다 */ } }); t.IsBackground = true; t.Start(); }

  // 서버를 켠다. 그 자리(port)를 다른 프로그램이나 윈도우가 쓰고 있으면 null
  public static YeoljinServer Open(string root, string saves, int port) {
    TcpListener door = new TcpListener(IPAddress.Loopback, port);
    try { door.Start(256); } catch (SocketException e) { if (e.SocketErrorCode == SocketError.AddressAlreadyInUse || e.SocketErrorCode == SocketError.AccessDenied) return null; throw; }
    return new YeoljinServer(Path.GetFullPath(root).TrimEnd('\\'), Path.GetFullPath(saves), door);
  }
  // 그 자리에 이 폴더의 게임이 이미 켜져 있나
  public static bool Mine(string root, int port) {
    try { using (TcpClient c = Ask(port, "/here?" + Uri.EscapeDataString(Path.GetFullPath(root).TrimEnd('\\')))) { byte[] b = new byte[64]; c.ReceiveTimeout = 3000; int n = c.GetStream().Read(b, 0, b.Length); return Encoding.ASCII.GetString(b, 0, n).Contains(" 204 "); } } catch { return false; }
  }
  // 곧 꺼지려던 서버라면 새 창이 이어질 때까지 붙잡아 둔다
  static TcpClient held; public static void Hold(int port) { try { held = Ask(port, "/live"); } catch { /* 그사이 꺼짐 */ } }
  static TcpClient Ask(int port, string path) { TcpClient c = new TcpClient(); c.Connect(IPAddress.Loopback, port); byte[] b = Encoding.ASCII.GetBytes("GET " + path + " HTTP/1.1\r\nHost: localhost:" + port + "\r\n\r\n"); c.GetStream().Write(b, 0, b.Length); return c; }

  class Request { public string Method, Path, Query; public Dictionary<string, string> Head = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase); public byte[] Body = new byte[0]; public string this[string k] { get { string v; return Head.TryGetValue(k, out v) ? v : ""; } } }

  // 한 연결에서 오는 물음에 차례로 답한다. 브라우저는 연결 여섯 개쯤을 열어 두고 되풀이해 쓴다
  void Talk(TcpClient c) {
    using (c) {
      c.NoDelay = true; NetworkStream s = c.GetStream(); byte[] b = new byte[65536]; int n = 0;
      for (;;) {
        int end; while ((end = End(b, n)) < 0) { if (n == b.Length) return; int k = s.Read(b, n, b.Length - n); if (k <= 0) return; n += k; }
        string[] L = Encoding.ASCII.GetString(b, 0, end).Split(new[] { "\r\n" }, StringSplitOptions.None), F = L[0].Split(' '); if (F.Length != 3) return;
        Request q = new Request(); q.Method = F[0]; int m = F[1].IndexOf('?'); q.Path = m < 0 ? F[1] : F[1].Substring(0, m); q.Query = m < 0 ? "" : F[1].Substring(m + 1);
        for (int i = 1; i < L.Length; i++) { int at = L[i].IndexOf(':'); if (at > 0) q.Head[L[i].Substring(0, at).Trim()] = L[i].Substring(at + 1).Trim(); }
        n -= end + 4; Buffer.BlockCopy(b, end + 4, b, 0, n);
        int size = 0; if (q["Content-Length"] != "" && !int.TryParse(q["Content-Length"], out size) || size < 0 || size > 20000000) return;
        if (size > 0) { q.Body = new byte[size]; int have = Math.Min(n, size); Buffer.BlockCopy(b, 0, q.Body, 0, have); n -= have; Buffer.BlockCopy(b, have, b, 0, n); while (have < size) { int k = s.Read(q.Body, have, size - have); if (k <= 0) return; have += k; } }
        if (q.Path == "/live") { Stay(s); return; }
        try { Answer(q, s); } catch (IOException) { return; }
      }
    }
  }
  static int End(byte[] b, int n) { for (int i = 3; i < n; i++) if (b[i] == 10 && b[i - 1] == 13 && b[i - 2] == 10 && b[i - 3] == 13) return i - 3; return -1; }

  // 게임 창이 열려 있는 동안 이어 두는 줄. 끊기면 창이 닫힌 것이다
  void Stay(NetworkStream s) {
    Send(s, 200, "content-type: text/event-stream\r\ncache-control: no-store\r\nconnection: close\r\n", null); byte[] b = Encoding.ASCII.GetBytes("retry: 2000\n\n"); s.Write(b, 0, b.Length);
    Interlocked.Increment(ref live); Seen = true; try { while (s.Read(b, 0, b.Length) > 0) { } } catch (IOException) { } finally { Interlocked.Exchange(ref quiet, DateTime.UtcNow.Ticks); Interlocked.Decrement(ref live); }
  }
  static void Send(Stream s, int code, string head, byte[] body) {
    byte[] h = Encoding.ASCII.GetBytes("HTTP/1.1 " + code + " " + Words[code] + "\r\n" + head + (body != null ? "content-length: " + body.Length + "\r\n" : "") + "\r\n"); s.Write(h, 0, h.Length); if (body != null) s.Write(body, 0, body.Length);
  }
  static readonly byte[] None = new byte[0]; const string Save = "content-type: application/json; charset=utf-8\r\ncache-control: no-store\r\n";

  void Answer(Request q, NetworkStream s) {
    if (!Regex.IsMatch(q["Host"], @"^(localhost|127\.0\.0\.1)(:\d+)?\z")) { Send(s, 403, "", None); return; }   // 다른 이름으로 찾아온 것은 이 컴퓨터의 게임 창이 아니다
    if (Regex.IsMatch(q.Path, "%(?![0-9A-Fa-f]{2})")) { Send(s, 400, "", None); return; }
    string p = Uri.UnescapeDataString(q.Path);
    if (p == "/here") { bool same = string.Equals(Uri.UnescapeDataString(q.Query), root, StringComparison.OrdinalIgnoreCase); Send(s, same ? 204 : 404, "", same ? null : None); return; }
    if (p.StartsWith("/save/", StringComparison.Ordinal)) { Keep(q, p.Substring(6), s); return; }
    string file; try { file = Path.GetFullPath(root + (p.EndsWith("/") ? p + "index.html" : p).Replace('/', '\\')); } catch { Send(s, 404, "", None); return; }
    if (!file.StartsWith(root + "\\", StringComparison.OrdinalIgnoreCase)) { Send(s, 403, "", None); return; }
    if (file.IndexOf("\\.", root.Length, StringComparison.Ordinal) >= 0 || !File.Exists(file)) { Send(s, 404, "", q.Method == "HEAD" ? null : Encoding.ASCII.GetBytes("not found")); return; }   // .window에는 창의 개인 기록이 있으므로 보여 주지 않는다
    // 바뀐 파일만 다시 보낸다: 그림과 소리를 화면마다 새로 받지 않아서 빨리 뜬다
    using (FileStream f = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
      string tag = "\"" + Base36(f.Length) + "-" + Base36((long)Math.Round((File.GetLastWriteTimeUtc(file) - Epoch).TotalMilliseconds)) + "\"", keep = "etag: " + tag + "\r\ncache-control: no-cache\r\n", mime;
      if (q["If-None-Match"] == tag) { Send(s, 304, keep, null); return; }
      if (!Mime.TryGetValue(Path.GetExtension(file).ToLowerInvariant(), out mime)) mime = "application/octet-stream";
      Send(s, 200, "content-type: " + mime + "\r\ncontent-length: " + f.Length + "\r\n" + keep, null); if (q.Method != "HEAD") f.CopyTo(s);
    }
  }
  // 저장 파일: GET /save/ (목록), GET|PUT|DELETE /save/이름
  void Keep(Request q, string name, NetworkStream s) {
    if (name == "" && q.Method == "GET") {
      List<string> L = new List<string>(); if (Directory.Exists(saves)) foreach (string f in Directory.GetFiles(saves)) if (f.EndsWith(".json", StringComparison.Ordinal)) L.Add("\"" + Path.GetFileNameWithoutExtension(f) + "\"");
      Send(s, 200, Save, Encoding.UTF8.GetBytes("[" + string.Join(",", L) + "]")); return;
    }
    if (!Regex.IsMatch(name, @"^[0-9A-Za-z_-]{1,40}\z")) { Send(s, 400, "", None); return; }
    string file = Path.Combine(saves, name + ".json");
    if (q.Method == "GET") { byte[] b = null; lock (pen) if (File.Exists(file)) b = File.ReadAllBytes(file); if (b == null) Send(s, 404, "", None); else Send(s, 200, Save, b); }
    else if (q.Method == "PUT") { int code = 204; if (!IsJson(q.Body)) code = 400; else try { lock (pen) Write(file, q.Body); } catch (Exception) { code = 500; } Send(s, code, "", code == 204 ? null : None); }
    else if (q.Method == "DELETE") { try { lock (pen) File.Delete(file); } catch (Exception) { /* 다른 프로그램이 쥐고 있음 */ } Send(s, 204, "", null); }
    else Send(s, 405, "", None);
  }
  // 온전한 JSON인가. 쓰다 만 저장이 앞의 저장을 덮지 않게 한다. 윈도우에 든 해석기는 끝이 잘못된 것도 받아 주므로 직접 훑는다
  static bool IsJson(byte[] b) { string t = Encoding.UTF8.GetString(b); int i = 0; return Value(t, ref i, 0) && Skip(t, ref i) == t.Length; }
  static readonly Regex Plain = new Regex(@"\G(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)", RegexOptions.CultureInvariant), Text = new Regex(@"\G""[^""\\\x00-\x1f]*(?:\\(?:[""\\/bfnrt]|u[0-9A-Fa-f]{4})[^""\\\x00-\x1f]*)*""", RegexOptions.CultureInvariant);
  static int Skip(string t, ref int i) { while (i < t.Length && (t[i] == ' ' || t[i] == '\t' || t[i] == '\n' || t[i] == '\r')) i++; return i; }
  static bool Take(Regex r, string t, ref int i) { Match m = r.Match(t, i); if (!m.Success) return false; i += m.Length; return true; }
  static bool Value(string t, ref int i, int deep) {
    if (Skip(t, ref i) >= t.Length || deep > 400) return false; char c = t[i]; if (c == '"') return Take(Text, t, ref i); if (c != '{' && c != '[') return Take(Plain, t, ref i);
    char shut = c == '{' ? '}' : ']'; i++; if (Skip(t, ref i) < t.Length && t[i] == shut) { i++; return true; }
    for (;;) {
      if (c == '{') { Skip(t, ref i); if (!Take(Text, t, ref i) || Skip(t, ref i) >= t.Length || t[i++] != ':') return false; }
      if (!Value(t, ref i, deep + 1) || Skip(t, ref i) >= t.Length) return false; if (t[i] == shut) { i++; return true; } if (t[i++] != ',') return false;
    }
  }
  // 다 쓴 뒤에 바꿔 넣는다: 쓰는 도중에 컴퓨터가 꺼져도 앞의 저장은 남는다. 백신이나 백업 프로그램이 파일을 잠깐 붙잡고 있으면 조금 뒤에 다시 해 본다
  void Write(string file, byte[] body) {
    Directory.CreateDirectory(saves); string tmp = file + ".tmp"; using (FileStream f = new FileStream(tmp, FileMode.Create, FileAccess.Write)) { f.Write(body, 0, body.Length); f.Flush(true); }
    for (int i = 0; ; i++) try { if (File.Exists(file)) File.Replace(tmp, file, null); else File.Move(tmp, file); return; } catch (Exception) { if (i > 7) { File.Copy(tmp, file, true); File.Delete(tmp); return; } Thread.Sleep(25); }
  }
  static string Base36(long v) { if (v == 0) return "0"; StringBuilder t = new StringBuilder(); for (; v > 0; v /= 36) t.Insert(0, "0123456789abcdefghijklmnopqrstuvwxyz"[(int)(v % 36)]); return t.ToString(); }
}
