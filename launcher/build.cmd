@echo off
rem Builds "OpenUI Park.exe" with the C# compiler that comes with Windows.
cd /d "%~dp0.."
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /optimize+ /out:"OpenUI Park.exe" /win32icon:art\logo\openui-park.ico /r:System.Windows.Forms.dll /r:System.Drawing.dll launcher\launcher.cs
