#define UNICODE
#define _UNICODE
#include <windows.h>
#include <stdio.h>

static void fail(const wchar_t *msg) {
  MessageBoxW(NULL, msg, L"FieldKit", MB_OK | MB_ICONERROR);
}

int WINAPI wWinMain(HINSTANCE inst, HINSTANCE prev, PWSTR cmd, int show) {
  (void)inst; (void)prev; (void)cmd; (void)show;
  wchar_t exe[MAX_PATH];
  if (!GetModuleFileNameW(NULL, exe, MAX_PATH)) {
    fail(L"Could not find FieldKit.exe path.");
    return 1;
  }
  wchar_t *slash = wcsrchr(exe, L'\\');
  if (!slash) {
    fail(L"Could not find FieldKit folder.");
    return 1;
  }
  *slash = 0;
  if (!SetCurrentDirectoryW(exe)) {
    fail(L"Could not open the FieldKit folder.");
    return 1;
  }
  wchar_t cmdline[] = L"node.exe open-dashboard.mjs";
  STARTUPINFOW si;
  PROCESS_INFORMATION pi;
  ZeroMemory(&si, sizeof(si));
  ZeroMemory(&pi, sizeof(pi));
  si.cb = sizeof(si);
  if (!CreateProcessW(NULL, cmdline, NULL, NULL, FALSE, CREATE_NEW_CONSOLE, NULL, exe, &si, &pi)) {
    fail(L"Node.js is required. Install Node.js, then open FieldKit.exe again.");
    return 1;
  }
  WaitForSingleObject(pi.hProcess, INFINITE);
  DWORD code = 1;
  GetExitCodeProcess(pi.hProcess, &code);
  CloseHandle(pi.hProcess);
  CloseHandle(pi.hThread);
  return (int)code;
}
