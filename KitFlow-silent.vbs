' Launcher silencioso: sobe o KitFlow sem janela de console.
' Para ver logs ou encerrar com Ctrl+C, use KitFlow.bat.
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
dim folder
folder = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = folder
sh.Run "cmd /c """ & folder & "\KitFlow.bat""", 0, False
