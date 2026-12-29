using System;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Text.RegularExpressions;

namespace Nowis {
  public sealed class GrantError:Exception {}
  public sealed class ExistingClip:Exception {}
  public sealed class Reply {
    public string token,storageKey,uploadUrl,uploadId,intent,id;
    public int partSize;
    public string[] urls;
  }
  public static class Network {
    const string Api="https://nowis.store/api/vr/cinema";
    static readonly HttpClient client=new HttpClient(new HttpClientHandler{UseCookies=false,AllowAutoRedirect=false}){
      Timeout=TimeSpan.FromMinutes(15)
    };
    static async Task<Reply> Send(string token,object body,bool pair=false) {
      var json=new JavaScriptSerializer();
      using(var request=new HttpRequestMessage(HttpMethod.Post,Api+(pair?"/device":""))) {
        request.Headers.Authorization=new AuthenticationHeaderValue("Bearer",token);
        request.Content=new StringContent(json.Serialize(body),Encoding.UTF8,"application/json");
        using(var response=await client.SendAsync(request)) {
          int status=(int)response.StatusCode;
          if(status==401||status==403)throw new GrantError();
          if(status==409)throw new ExistingClip();
          if(!response.IsSuccessStatusCode)throw new ApplicationException("Réponse de NOWIS "+status);
          return json.Deserialize<Reply>(await response.Content.ReadAsStringAsync());
        }
      }
    }
    public static async Task<string> Pair(string code) {
      if(!Regex.IsMatch(code,@"^nw-pair-[A-Za-z0-9_-]{43}$"))throw new GrantError();
      var reply=await Send(code,new {},true);
      if(!Regex.IsMatch(reply.token??"",@"^nw-sync-[A-Za-z0-9_-]{43}$"))throw new GrantError();
      return reply.token;
    }
    static async Task Put(string url,byte[] buffer,int count) {
      var uri=new Uri(url);
      if(uri.Scheme!="https" || !uri.Host.EndsWith(".amazonaws.com",StringComparison.OrdinalIgnoreCase))
        throw new ApplicationException("Adresse de stockage inattendue.");
      for(int attempt=0;;attempt++) {
        try {
          using(var part=new ByteArrayContent(buffer,0,count)){
            part.Headers.ContentType=new MediaTypeHeaderValue("video/mp4");
            using(var response=await client.PutAsync(uri,part)){
              if(response.IsSuccessStatusCode)return;
              throw new HttpRequestException();
            }
          }
        }catch(Exception e) when(attempt<3 && (e is HttpRequestException || e is TaskCanceledException)) {
          await Task.Delay(2000<<attempt);
        }
      }
    }
    public static async Task Upload(string token,string id,string title,string poster,FileStream file,Action<string> progress,Func<bool> paused) {
      long size=file.Length;
      var r=await Send(token,new {action="prepare",id,size,multipart=true});
      var receipt=new Dictionary<string,object>{{"id",id},{"size",size},{"intent",r.intent},{"storageKey",r.storageKey}};
      if(r.uploadId!=null)receipt.Add("uploadId",r.uploadId);
      bool publishing=false;
      try {
        string[] urls=r.uploadId==null?new[]{r.uploadUrl}:r.urls;
        int partSize=r.uploadId==null?checked((int)size):r.partSize;
        if(partSize<=0||partSize>128*1024*1024||urls.Length!=(size+partSize-1)/partSize)throw new InvalidDataException();
        var buffer=new byte[partSize];
        for(int i=0;i<urls.Length;i++){
          if(paused())throw new OperationCanceledException();
          int n=(int)Math.Min(size-file.Position,partSize),done=0;
          while(done<n){
            int got=await file.ReadAsync(buffer,done,n-done);
            if(got==0)throw new EndOfStreamException();
            done+=got;
          }
          progress(title+" · envoi "+(i+1)+"/"+urls.Length);
          await Put(urls[i],buffer,n);
        }
        if(paused() || file.Position!=size)throw new OperationCanceledException();
        receipt.Add("action","publish");receipt.Add("title",title);receipt.Add("poster",poster);
        publishing=true;
        progress(title+" · publication");
        var result=await Send(token,receipt);
        if(result.id!=id)throw new InvalidDataException();
      } catch {
        if(!publishing && r.uploadId!=null) {
          receipt["action"]="abort";
          try{await Send(token,receipt);}catch{}
        }
        throw;
      }
    }
  }
}
