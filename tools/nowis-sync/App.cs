using System;
using System.IO;
using System.Net;
using System.Text;
using System.Drawing;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Security.Cryptography;
using System.Diagnostics;
using System.Linq;
using System.Web.Script.Serialization;

[assembly:System.Reflection.AssemblyTitle("NOWIS Vidéothèque")]
[assembly:System.Reflection.AssemblyVersion("1.0.0.0")]
namespace Nowis {
  sealed class App:Form {
    const string Page="https://nowis.store/vr/import.html#pc";
    static readonly string Data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"NowisVideo");
    static readonly string Db=Path.Combine(Data,"etat.json");
    static readonly string ProgramPath=Path.Combine(Data,"NowisVideo.exe");
    static readonly string Link=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup),"NOWIS Vidéothèque.lnk");
    readonly Scanner scanner=new Scanner();
    readonly Timer timer=new Timer{Interval=30000};
    readonly NotifyIcon tray=new NotifyIcon{Icon=SystemIcons.Application,Text="NOWIS Vidéothèque",Visible=true};
    readonly TextBox code=new TextBox{UseSystemPasswordChar=true,Width=270,MaxLength=80};
    readonly ListBox log=new ListBox{Width=578,Height=116,HorizontalScrollbar=true};
    readonly Label status=new Label{AutoSize=true,MaximumSize=new Size(575,0)};
    readonly Label paths=new Label{AutoSize=true,MaximumSize=new Size(575,0)};
    readonly CheckBox startup=new CheckBox{AutoSize=true,Text="Démarrer avec ma session Windows",Checked=true};
    readonly Button pair=new Button{AutoSize=true,Text="Activer et publier les nouveaux MP4"};
    readonly Button pause=new Button{AutoSize=true,Text="Pause"};
    readonly Button remove=new Button{AutoSize=true,Text="Déjumeler ce PC"};
    string token,root;
    Settings state;
    bool busy,quitting,settingUp;
    public App(bool minimized) {
      Text="NOWIS  ·  Vidéothèque";
      Font=new Font("Segoe UI",10);
      ClientSize=new Size(630,530);MinimumSize=new Size(615,520);
      StartPosition=FormStartPosition.CenterScreen;
      BackColor=Color.FromArgb(252,247,241);
      var panel=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,AutoScroll=true,Padding=new Padding(16)};
      Controls.Add(panel);
      panel.Controls.Add(new Label{Text="Vidéothèque  /  Nowis Morin",AutoSize=true,Font=new Font("Segoe UI",17,FontStyle.Bold)});
      panel.Controls.Add(paths);
      panel.Controls.Add(new Label{AutoSize=true,MaximumSize=new Size(575,0),Text="Les nouveaux MP4 déposés directement ici seront publics sur nowis.store. Les fichiers déjà présents et les sous-dossiers sont ignorés. Fermer la fenêtre laisse la surveillance active. La reprise inclut les ajouts faits pendant la pause."});
      var url=new LinkLabel{Text="Obtenir un code ou révoquer l’accès sur NOWIS",AutoSize=true};
      url.LinkClicked+=(s,e)=>Process.Start(Page);
      panel.Controls.Add(url);
      var row=new FlowLayoutPanel{AutoSize=true};
      row.Controls.Add(code);row.Controls.Add(pair);panel.Controls.Add(row);
      panel.Controls.Add(startup);
      var actions=new FlowLayoutPanel{AutoSize=true};
      var quit=new Button{AutoSize=true,Text="Quitter"};
      actions.Controls.AddRange(new Control[]{pause,remove,quit});
      panel.Controls.Add(actions);panel.Controls.Add(status);panel.Controls.Add(log);
      var menu=new ContextMenuStrip();
      menu.Items.Add("Afficher NOWIS",null,(s,e)=>Display());
      menu.Items.Add("Quitter",null,(s,e)=>ExitApp());
      tray.ContextMenuStrip=menu;
      tray.DoubleClick+=(s,e)=>Display();
      quit.Click+=(s,e)=>ExitApp();
      FormClosing+=(s,e)=>{
        if(!quitting && e.CloseReason==CloseReason.UserClosing){
          e.Cancel=true;Hide();
          tray.ShowBalloonTip(3000,"NOWIS","Double-clique sur l’icône près de l’heure pour rouvrir la fenêtre.",ToolTipIcon.Info);
        }
      };
      FormClosed+=(s,e)=>tray.Dispose();
      startup.CheckedChanged+=(s,e)=>{
        if(state==null || settingUp)return;
        try{SetStartup(startup.Checked);}catch{MessageBox.Show("Impossible de modifier le démarrage de Windows.");}
        settingUp=true;startup.Checked=File.Exists(Link);settingUp=false;
      };
      remove.Click+=(s,e)=>{
        if(busy || state==null)return;
        if(MessageBox.Show("Retirer l’autorisation locale et le démarrage automatique ? Les vidéos publiées resteront en ligne. Tu peux aussi révoquer les accès sur NOWIS.","NOWIS",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
        try{
          SetStartup(false);
          File.Delete(Db);state=null;token=null;RefreshState();
          Log("Accès local retiré. Pour révoquer le jeton sur le site, utilise le lien ci-dessus.");
        }catch{Log("Retrait impossible. Vérifie les droits Windows.");}
      };
      pause.Click+=(s,e)=>{
        if(state==null)return;
        state.Paused=!state.Paused;
        Save();RefreshState();
        if(!state.Paused)Run();
      };
      pair.Click+=(s,e)=>ActivateDevice();
      timer.Tick+=(s,e)=>Run();
      Shown+=(s,e)=>{
        Directory.CreateDirectory(Data);
        string home=Environment.GetEnvironmentVariable("OneDriveConsumer") ??
          Environment.GetEnvironmentVariable("OneDrive") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),"OneDrive");
        root=new[]{"Vidéos","Videos"}.Select(x=>Path.Combine(home,x)).FirstOrDefault(dir=>Scanner.Roots(dir).All(Directory.Exists))??Path.Combine(home,"Vidéos");
        if(File.Exists(Db)) {
          try{
            state=new JavaScriptSerializer().Deserialize<Settings>(File.ReadAllText(Db));
            root=state.Root;
            token=Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(state.Secret),null,DataProtectionScope.CurrentUser));
            settingUp=true;startup.Checked=File.Exists(Link);settingUp=false;
          }catch{MessageBox.Show("Les données locales ne sont pas lisibles. Aucun fichier ne sera envoyé.");ExitApp();return;}
        }
        paths.Text=String.Join(Environment.NewLine,Scanner.Roots(root));
        RefreshState();timer.Start();
        if(minimized && state!=null)Hide();
        Run();
      };
    }
    void Display(){Show();WindowState=FormWindowState.Normal;Activate();}
    void ExitApp(){quitting=true;timer.Stop();Close();}
    void Log(string text){
      if(log.Items.Count>120)log.Items.RemoveAt(120);
      log.Items.Insert(0,DateTime.Now.ToString("HH:mm:ss")+"  "+text);
    }
    void RefreshState(){
      bool connected=state!=null;
      pause.Enabled=connected;pause.Text=connected&&state.Paused?"Reprendre":"Pause";
      pair.Enabled=!busy;remove.Enabled=connected&&!busy;
      pair.Text=connected?"Renouveler le jumelage":"Activer la publication";
      status.Text=!connected?"Colle ton code à usage unique dans le champ ci-dessus.":state.Paused?"Surveillance en pause":"Surveillance active · vérification toutes les 30 secondes";
    }
    void Save(){
      string temp=Db+".tmp";
      File.WriteAllText(temp,new JavaScriptSerializer().Serialize(state));
      if(File.Exists(Db))File.Replace(temp,Db,null);
      else File.Move(temp,Db);
    }
    void SetStartup(bool enabled){
      if(!enabled){File.Delete(Link);return;}
      dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
      dynamic shortcut=shell.CreateShortcut(Link);
      shortcut.TargetPath=ProgramPath;shortcut.Arguments="--tray";shortcut.WorkingDirectory=Data;
      shortcut.Description="Publication des nouveaux MP4 sur nowis.store";shortcut.Save();
    }
    async void ActivateDevice(){
      if(busy)return;
      if(!Scanner.Roots(root).All(Directory.Exists)){Log("Les deux dossiers doivent être présents et accessibles dans OneDrive.");return;}
      busy=true;RefreshState();
      try{
        if(!System.Text.RegularExpressions.Regex.IsMatch(code.Text.Trim(),@"^nw-pair-[A-Za-z0-9_-]{43}$"))throw new GrantError();
        var initial=state??await Task.Run(()=>Scanner.Baseline(root));
        if(!String.Equals(Application.ExecutablePath,ProgramPath,StringComparison.OrdinalIgnoreCase))
          File.Copy(Application.ExecutablePath,ProgramPath,true);
        string credential=await Network.Pair(code.Text.Trim());
        initial.Secret=Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(credential),null,DataProtectionScope.CurrentUser));
        state=initial;token=credential;state.Paused=false;
        Save();
        try{SetStartup(startup.Checked);}catch{Log("Démarrage automatique indisponible. Lance NOWIS manuellement à la connexion.");}
        settingUp=true;startup.Checked=File.Exists(Link);settingUp=false;
        Log("PC jumelé. "+state.Existing.Count+" fichiers initiaux exclus.");
      }catch(GrantError){Log("Code invalide ou expiré. Demande un nouveau code sur NOWIS.");}
      catch{Log("Activation impossible. Vérifie les dossiers, le réseau et les droits Windows.");}
      finally{code.Clear();busy=false;RefreshState();}
    }
    bool Paused(){return quitting||state==null||state.Paused;}
    async Task ProcessFile(Clip clip){
      var title=Scanner.Title(clip.Path);
      if(clip.Size<4096||clip.Size>4294967296L)throw new ApplicationException("Taille non prise en charge (4 Go maximum).");
      status.Text="Vérification · "+title;
      using(var file=await Task.Run(()=>new FileStream(clip.Path,FileMode.Open,FileAccess.Read,FileShare.Read,1048576,true))){
        if(file.Length!=clip.Size || clip.Stamp!=file.Length+"-"+File.GetLastWriteTimeUtc(clip.Path).Ticks)return;
        string id=await Task.Run(()=>Scanner.Id(file));
        if(Paused())return;
        if(state.Ids.Contains(id) || await Task.Run(()=>Scanner.BaselineCopy(state,clip,id))){
          Log("Copie déjà connue, ignorée · "+title);
        }else{
          status.Text="Création de la miniature · "+title;
          string poster=await Poster.Capture(clip.Path);
          if(Paused())return;
          try {
            await Network.Upload(token,id,title,poster,file,s=>status.Text=s,Paused);
            Log("Publié · "+title);
          }catch(ExistingClip){Log("Déjà en ligne · "+title);}
          state.Ids.Add(id);
        }
        state.Sent[clip.Key]=clip.Stamp;
        Save();
      }
    }
    async void Run(){
      if(busy||Paused())return;
      busy=true;RefreshState();
      try{
        var files=await Task.Run(()=>Scanner.Read(root));
        foreach(var clip in scanner.Ready(state,files,DateTime.UtcNow)){
          if(Paused())break;
          try{await ProcessFile(clip);}
          catch(GrantError){
            state.Paused=true;Save();
            Log("Autorisation expirée ou révoquée. Renouvelle le jumelage.");
            tray.ShowBalloonTip(5000,"NOWIS","Le PC doit être jumelé à nouveau.",ToolTipIcon.Warning);
            break;
          }
          catch(OperationCanceledException) when(Paused()){break;}
          catch(Exception e){
            Log(Scanner.Title(clip.Path)+" · "+(e is ApplicationException?e.Message:"Fichier occupé, accès OneDrive ou réseau indisponible.")+" Nouvel essai prévu.");
          }
        }
      }catch{Log("Lecture des dossiers impossible. Nouvel essai prévu.");}
      finally{busy=false;RefreshState();}
    }
    [STAThread] static void Main(string[] args){
      ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
      using(var guard=new System.Threading.Mutex(true,"Local\\NowisVideo1",out bool first)){
        if(!first){MessageBox.Show("NOWIS est déjà ouvert. Utilise son icône près de l’heure.");return;}
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new App(args.Contains("--tray")));
      }
    }
  }
}
