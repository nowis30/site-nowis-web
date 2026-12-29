using System;
using System.IO;
using System.Linq;
using Nowis;
class ScanTest {
  static void Check(bool ok,string label){if(!ok)throw new Exception(label);Console.WriteLine(label+" OK");}
  static void Main(){
    var root=Directory.CreateDirectory(Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString())).FullName;
    try{
      var dirs=Scanner.Roots(root);
      foreach(var dir in dirs)Directory.CreateDirectory(dir);
      var before=Path.Combine(dirs[0],"initial.mp4");
      File.WriteAllText(before,"old");
      var state=Scanner.Baseline(root);
      var watch=new Scanner();
      File.WriteAllText(Path.Combine(root,"personnel.mp4"),"private");
      File.WriteAllText(Path.Combine(dirs[0],"BéBé.mp4"),"private");
      File.WriteAllText(Path.Combine(dirs[1],"test.part.mp4"),"partial");
      Directory.CreateDirectory(Path.Combine(dirs[1],"perso"));
      File.WriteAllText(Path.Combine(dirs[1],"perso","autre.mp4"),"nested");
      Check(Scanner.Read(root).Count==1,"scope");
      var dest=Path.Combine(dirs[0],"mon-clipe.MP4");
      File.WriteAllText(dest,"a");
      DateTime t=DateTime.UtcNow;
      Check(!watch.Ready(state,Scanner.Read(root),t).Any(),"first scan");
      File.AppendAllText(dest,"bc");
      Check(!watch.Ready(state,Scanner.Read(root),t.AddSeconds(50)).Any(),"changed file");
      Check(!watch.Ready(state,Scanner.Read(root),t.AddSeconds(80)).Any(),"stability");
      var clip=watch.Ready(state,Scanner.Read(root),t.AddSeconds(105)).Single();
      string id;
      using(var file=File.OpenRead(clip.Path))id=Scanner.Id(file);
      Check(!Scanner.BaselineCopy(state,clip,id),"different file same length");
      state.Sent[clip.Key]=clip.Stamp;
      Check(!watch.Ready(state,Scanner.Read(root),t.AddSeconds(140)).Any(),"restart");
      var copy=Path.Combine(dirs[1],"copie.mp4");
      File.Copy(dest,copy);
      using(var f=File.OpenRead(copy))Check(Scanner.Id(f)==id,"identical in both folders");
      using(var f=File.OpenRead(before))Check(Scanner.BaselineCopy(state,clip,Scanner.Id(f)),"initial copy");
      Check(Scanner.Title("lumière-ensemble (1).mp4")=="lumière ensemble","title");
    }finally{Directory.Delete(root,true);}
  }
}
