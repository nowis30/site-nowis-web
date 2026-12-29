using System;
using System.IO;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace Nowis {
  static class Poster {
    // This runs on the UI dispatcher. No external decoder, audio output or
    // network stream is used for the local thumbnail.
    public static async Task<string> Capture(string path) {
      var player=new MediaPlayer{IsMuted=true,Volume=0,ScrubbingEnabled=true};
      var opened=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
      player.MediaOpened+=(s,e)=>opened.TrySetResult(true);
      player.MediaFailed+=(s,e)=>opened.TrySetResult(false);
      try {
        player.Open(new Uri(path,UriKind.Absolute));
        if(await Task.WhenAny(opened.Task,Task.Delay(45000))!=opened.Task || !await opened.Task ||
           !player.HasVideo || !player.NaturalDuration.HasTimeSpan || player.NaturalVideoWidth<1 || player.NaturalVideoHeight<1)
          throw new ApplicationException("Lecture impossible. Vérifie OneDrive et le format MP4 (H.264 recommandé).");
        var duration=player.NaturalDuration.TimeSpan.TotalSeconds;
        if(duration<=0)throw new ApplicationException("Durée indisponible.");
        double score=-1;
        RenderTargetBitmap best=null;
        foreach(double fraction in new double[]{.20,.47,.74}){
          double target=duration*fraction;
          player.Position=TimeSpan.FromSeconds(target);
          player.Play();
          for(int t=0;t<35;t++) {
            await Task.Delay(120);
            if(t>=3 && Math.Abs(player.Position.TotalSeconds-target)<2)break;
          }
          player.Pause();
          await Task.Delay(180);
          var visual=new DrawingVisual();
          double w=player.NaturalVideoWidth,h=player.NaturalVideoHeight;
          double fit=Math.Min(640/w,360/h);
          var rect=new Rect((640-w*fit)/2,(360-h*fit)/2,w*fit,h*fit);
          using(var ctx=visual.RenderOpen()){
            ctx.DrawRectangle(new SolidColorBrush(Color.FromRgb(24,18,34)),null,new Rect(0,0,640,360));
            ctx.DrawVideo(player,rect);
          }
          var bmp=new RenderTargetBitmap(640,360,96,96,PixelFormats.Pbgra32);
          bmp.Render(visual);
          var bytes=new byte[640*360*4];
          bmp.CopyPixels(bytes,640*4,0);
          double sum=0,squares=0,edges=0,n=0;
          for(int y=(int)rect.Top+4;y<rect.Bottom-4;y+=3){
            double prev=0;
            for(int x=(int)rect.Left+4;x<rect.Right-4;x+=3){
              int i=(640*y+x)*4;
              double l=(bytes[i]+2*bytes[i+1]+bytes[i+2])/4.0;
              n++;sum+=l;squares+=l*l;edges+=Math.Abs(prev-l);prev=l;
            }
          }
          double mean=sum/n,contrast=Math.Sqrt(Math.Max(0,squares/n-mean*mean));
          double quality=contrast+edges/n+Math.Min(60,Math.Min(mean,255-mean))/3;
          if(quality>score && contrast>2){best=bmp;score=quality;}
        }
        if(best==null)throw new ApplicationException("Miniature vide ou vidéo encore incomplète.");
        using(var stream=new MemoryStream()){
          var encoder=new JpegBitmapEncoder{QualityLevel=82};
          encoder.Frames.Add(BitmapFrame.Create(best));
          encoder.Save(stream);
          return Convert.ToBase64String(stream.ToArray());
        }
      }finally{player.Close();}
    }
  }
}
