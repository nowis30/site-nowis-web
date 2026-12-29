using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text.RegularExpressions;

namespace Nowis {
  public sealed class Settings {
    public string Secret {get;set;}
    public string Root {get;set;}
    public Dictionary<string,long> Existing {get;set;} = new Dictionary<string,long>();
    public Dictionary<string,string> Sent {get;set;} = new Dictionary<string,string>();
    public List<string> Ids {get;set;} = new List<string>();
    public bool Paused {get;set;}
  }
  public sealed class Clip {
    public string Key,Path,Stamp;
    public long Size;
    public DateTime Seen;
  }
  public class Scanner {
    readonly Dictionary<string,Clip> pending=new Dictionary<string,Clip>();
    public static string[] Roots(string root) {
      return new[]{Path.Combine(root,"USB_16GB","vidéo"),Path.Combine(root,"vidéo")};
    }
    public static List<Clip> Read(string root) {
      var list=new List<Clip>();
      int i=0;
      foreach(var dir in Roots(root)) {
        i++;
        foreach(var f in new DirectoryInfo(dir).EnumerateFiles("*",SearchOption.TopDirectoryOnly)) {
          string name=f.Name.Normalize().ToLowerInvariant();
          if(!name.EndsWith(".mp4",StringComparison.Ordinal) || name=="bébé.mp4" ||
            Regex.IsMatch(name,@"^(\.|~)|\.(tmp|part|partial|crdownload|temp)\.mp4$") ||
            (f.Attributes & (FileAttributes.Hidden|FileAttributes.System|FileAttributes.Temporary)) != 0) continue;
          list.Add(new Clip{Key=i+"/"+name,Path=f.FullName,Size=f.Length,Stamp=f.Length+"-"+f.LastWriteTimeUtc.Ticks});
        }
      }
      return list;
    }
    public static Settings Baseline(string root) {
      var s=new Settings{Root=root};
      foreach(var file in Read(root)) s.Existing[file.Key]=file.Size;
      return s;
    }
    public List<Clip> Ready(Settings state,List<Clip> files,DateTime now) {
      var result=new List<Clip>();
      var present=new HashSet<string>();
      foreach(var f in files) {
        if(state.Existing.ContainsKey(f.Key) || (state.Sent.TryGetValue(f.Key,out var previous) && previous==f.Stamp)) continue;
        present.Add(f.Key);
        if(!pending.TryGetValue(f.Key,out var old) || f.Stamp!=old.Stamp) {
          f.Seen=now; pending[f.Key]=f;
        } else if((now-old.Seen).TotalSeconds>=45) result.Add(f);
      }
      foreach(var key in pending.Keys.Where(k=>!present.Contains(k)).ToArray())pending.Remove(key);
      return result;
    }
    public static string Id(Stream input) {
      using(var sha=SHA256.Create()) {
        var hash=sha.ComputeHash(input);
        input.Position=0;
        return "auto-"+BitConverter.ToString(hash).Replace("-","").ToLowerInvariant();
      }
    }
    public static bool BaselineCopy(Settings state,Clip clip,string id) {
      // Compare bytes, not just names or sizes. No full-library download on setup.
      foreach(var other in state.Existing.Where(v=>v.Value==clip.Size)) {
        var dir=Roots(state.Root)[other.Key[0]-'1'];
        var path=Path.Combine(dir,Path.GetFileName(other.Key));
        if(!File.Exists(path))continue;
        using(var old=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read)){
          if(old.Length==clip.Size && Id(old)==id)return true;
        }
      }
      return false;
    }
    public static string Title(string path) {
      string name=Path.GetFileNameWithoutExtension(path).Normalize();
      name=Regex.Replace(name,@"(\s*\(\d+\))+$","");
      name=Regex.Replace(name,@"[_\s]+"," ").Trim();
      if(!name.Contains(" "))name=name.Replace('-',' ');
      if(name.Length>140)name=name.Substring(0,Char.IsHighSurrogate(name[139])?139:140);
      return String.IsNullOrWhiteSpace(name)?"Sans titre":name.Trim();
    }
  }
}
