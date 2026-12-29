# NOWIS Vidéothèque

Client Windows x64, .NET Framework 4.8. Les instructions d’activation sont dans Lisez-moi.txt.

Pour reconstruire le programme depuis ce dossier, ouvrir une invite développeur Visual Studio équipée de Roslyn et du kit de ciblage .NET Framework 4.8. Indiquer le chemin des assemblies de référence WPF si elles sont dans un sous-dossier.

```bat
csc -target:winexe -platform:x64 -deterministic -optimize+ -utf8output -codepage:65001 -out:NowisVideo.exe -r:System.dll,System.Core.dll,System.Drawing.dll,System.Windows.Forms.dll,System.Security.dll,System.Net.Http.dll,System.Web.Extensions.dll,WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,Microsoft.CSharp.dll App.cs Clips.cs Poster.cs Upload.cs
csc -out:ScanTest.exe -codepage:65001 Clips.cs tests\ScanTest.cs
ScanTest.exe
```

Le ZIP distribué dans public/vr contient le programme et le guide. Le processus normal observe les deux dossiers sans modifier les fichiers. Le serveur est le seul à fournir les adresses de dépôt S3. Le client utilise un jeton de publication dédié et protège sa copie par DPAPI. Les données locales restent dans le profil Windows.
