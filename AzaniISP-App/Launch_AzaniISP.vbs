' =========================================================================
' Azani ISP System - Silent Desktop Launcher
' Runs completely silently with no black console window.
' Uses the bundled DigiCert-signed JRE (bypasses Windows Smart App Control).
' =========================================================================
Option Explicit

Dim fso, wshShell, scriptDir, javawPath, jarPath

Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)

' Check if runtime is in the same folder or in AzaniISP-App subfolder
If fso.FileExists(scriptDir & "\runtime\bin\javaw.exe") Then
    javawPath = scriptDir & "\runtime\bin\javaw.exe"
    jarPath = scriptDir & "\app\azani-isp-system-1.0.0.jar"
ElseIf fso.FileExists(scriptDir & "\AzaniISP-App\runtime\bin\javaw.exe") Then
    javawPath = scriptDir & "\AzaniISP-App\runtime\bin\javaw.exe"
    jarPath = scriptDir & "\AzaniISP-App\app\azani-isp-system-1.0.0.jar"
Else
    javawPath = "javaw"
    jarPath = scriptDir & "\AzaniISP.jar"
End If

Set wshShell = CreateObject("WScript.Shell")
wshShell.CurrentDirectory = fso.GetParentFolderName(jarPath)
wshShell.Run """" & javawPath & """ -jar """ & jarPath & """", 0, False

Set wshShell = Nothing
Set fso = Nothing
