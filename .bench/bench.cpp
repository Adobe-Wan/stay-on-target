// CostBench: what does one update of a see-through overlay cost the game under it, and what makes it cheaper?
// Runs without Star Citizen: a stand-in "game" (a full-screen flip-model window, GPU bound) times its own frames while an
// overlay in another process updates in different ways. Reads no other program. Stops at the first key, click or mouse move.
//   CostBench.exe                 every variant, about 5 minutes, writes CostBench.csv and CostBench.txt beside itself
//   CostBench.exe quick           each variant for two seconds: does it run at all
//   CostBench.exe only=a,b,c      those variants
#include <windows.h>
#include <d3d11.h>
#include <dxgi1_5.h>
#include <d3dcompiler.h>
#include <dwmapi.h>
#include <dcomp.h>
#include <tlhelp32.h>
#include <shellapi.h>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>
#include <algorithm>

struct Shared {
  volatile LONG stop, seg, on, gameReady, overlayReady, fail;
  volatile LONG iters, probe, probeReady, pair; double target;
  struct Seg { double ms, gpu, jump; LONG frames, ups; } s[4096];
};
static Shared* sh; static RECT mon;
static double now() { static LARGE_INTEGER f; if (!f.QuadPart) QueryPerformanceFrequency(&f); LARGE_INTEGER c; QueryPerformanceCounter(&c); return c.QuadPart * 1000.0 / f.QuadPart; }
static const wchar_t* MAP = L"Local\\SotCostBench";
static bool openShared(bool make) {
  HANDLE h = make ? CreateFileMappingW(INVALID_HANDLE_VALUE, 0, PAGE_READWRITE, 0, sizeof(Shared), MAP) : OpenFileMappingW(FILE_MAP_ALL_ACCESS, 0, MAP);
  return h && (sh = (Shared*)MapViewOfFile(h, FILE_MAP_ALL_ACCESS, 0, 0, sizeof(Shared)));
}
static LRESULT CALLBACK wp(HWND h, UINT m, WPARAM w, LPARAM l) {
  if (m == WM_SETCURSOR) { SetCursor(0); return 1; }
  if (m == WM_MOUSEACTIVATE) return MA_NOACTIVATE;
  return DefWindowProcW(h, m, w, l);
}
static HWND win(const wchar_t* cls, DWORD ex, int x, int y, int w, int h) {
  WNDCLASSW c{}; c.lpfnWndProc = wp; c.hInstance = GetModuleHandleW(0); c.lpszClassName = cls; RegisterClassW(&c);
  return CreateWindowExW(ex, cls, cls, WS_POPUP, x, y, w, h, 0, 0, c.hInstance, 0);
}
static void pump() { MSG m; while (PeekMessageW(&m, 0, 0, 0, PM_REMOVE)) { TranslateMessage(&m); DispatchMessageW(&m); } }
static int die(const char* w, HRESULT r) { char b[160]; sprintf(b, "%s 0x%08lx", w, (unsigned long)r); FILE* f = fopen("CostBench-error.txt", "a"); if (f) { fprintf(f, "%s\n", b); fclose(f); } if (sh) InterlockedExchange(&sh->fail, 1); return 1; }
#define OK(x) { HRESULT r_ = (x); if (FAILED(r_)) return die(#x, r_); }

static const char* HLSL = R"(
cbuffer C : register(b0) { float t; uint n; float2 size; float4 box; float4 col; };
float4 vs(uint i : SV_VertexID) : SV_Position { float2 p = float2(i & 1, i >> 1); p = box.xy + p * box.zw; return float4(p.x / size.x * 2 - 1, 1 - p.y / size.y * 2, 0, 1); }
float4 load(float4 p : SV_Position) : SV_Target { float3 v = float3(p.xy / size, t); [loop] for (uint i = 0; i < n; i++) v = frac(sin(v.zxy * 12.9898 + v) * 437.585) ; return float4(v * 0.2, 1); }
float4 flat(float4 p : SV_Position) : SV_Target { float a = col.a * (0.6 + 0.4 * step(0.5, frac((p.x + p.y) / 16))); return float4(col.rgb * a, a); }
float4 solid(float4 p : SV_Position) : SV_Target { return col; }
)";
struct C { float t; UINT n; float size[2], box[4], col[4]; };
struct Gpu {
  ID3D11Device* d = 0; ID3D11DeviceContext* c = 0; IDXGIFactory5* f = 0; IDXGIDevice* xd = 0;
  ID3D11VertexShader* vs = 0; ID3D11PixelShader *load = 0, *flat = 0, *solid = 0; ID3D11Buffer* cb = 0; ID3D11BlendState* bl = 0;
  int init() {
    OK(D3D11CreateDevice(0, D3D_DRIVER_TYPE_HARDWARE, 0, D3D11_CREATE_DEVICE_BGRA_SUPPORT, 0, 0, D3D11_SDK_VERSION, &d, 0, &c));
    OK(d->QueryInterface(__uuidof(IDXGIDevice), (void**)&xd)); IDXGIAdapter* a; OK(xd->GetAdapter(&a)); OK(a->GetParent(__uuidof(IDXGIFactory5), (void**)&f));
    auto comp = [&](const char* e, const char* p, ID3DBlob** o) { ID3DBlob* err = 0; HRESULT r = D3DCompile(HLSL, strlen(HLSL), 0, 0, 0, e, p, 0, 0, o, &err); if (err) die((char*)err->GetBufferPointer(), r); return r; };
    ID3DBlob* b; OK(comp("vs", "vs_5_0", &b)); OK(d->CreateVertexShader(b->GetBufferPointer(), b->GetBufferSize(), 0, &vs));
    OK(comp("load", "ps_5_0", &b)); OK(d->CreatePixelShader(b->GetBufferPointer(), b->GetBufferSize(), 0, &load));
    OK(comp("flat", "ps_5_0", &b)); OK(d->CreatePixelShader(b->GetBufferPointer(), b->GetBufferSize(), 0, &flat));
    OK(comp("solid", "ps_5_0", &b)); OK(d->CreatePixelShader(b->GetBufferPointer(), b->GetBufferSize(), 0, &solid));
    D3D11_BUFFER_DESC q{}; q.ByteWidth = sizeof(C); q.BindFlags = D3D11_BIND_CONSTANT_BUFFER; OK(d->CreateBuffer(&q, 0, &cb));
    D3D11_BLEND_DESC e{}; auto& r = e.RenderTarget[0]; r.BlendEnable = 1; r.SrcBlend = r.SrcBlendAlpha = D3D11_BLEND_ONE; r.DestBlend = r.DestBlendAlpha = D3D11_BLEND_INV_SRC_ALPHA; r.BlendOp = r.BlendOpAlpha = D3D11_BLEND_OP_ADD; r.RenderTargetWriteMask = 15; OK(d->CreateBlendState(&e, &bl));
    return 0;
  }
  void quad(const C& k, ID3D11PixelShader* p) {
    c->UpdateSubresource(cb, 0, 0, &k, 0, 0); c->VSSetShader(vs, 0, 0); c->PSSetShader(p, 0, 0); c->VSSetConstantBuffers(0, 1, &cb); c->PSSetConstantBuffers(0, 1, &cb);
    c->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLESTRIP); c->Draw(4, 0);
  }
  ID3D11RenderTargetView* target(IDXGISwapChain1* s, int w, int h) {
    ID3D11Texture2D* t = 0; ID3D11RenderTargetView* v = 0; if (FAILED(s->GetBuffer(0, __uuidof(ID3D11Texture2D), (void**)&t))) return 0; d->CreateRenderTargetView(t, 0, &v); t->Release();
    c->OMSetRenderTargets(1, &v, 0); D3D11_VIEWPORT p{0, 0, (float)w, (float)h, 0, 1}; c->RSSetViewports(1, &p); return v;
  }
};

static int game() {
  int w = mon.right - mon.left, h = mon.bottom - mon.top; Gpu g; if (g.init()) return 1;
  HWND hw = win(L"CostBenchGame", WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, mon.left, mon.top, w, h);
  DXGI_SWAP_CHAIN_DESC1 s{}; s.Width = w; s.Height = h; s.Format = DXGI_FORMAT_R8G8B8A8_UNORM; s.SampleDesc.Count = 1; s.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT; s.BufferCount = 3; s.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD; s.Flags = DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING;
  IDXGISwapChain1* sc; OK(g.f->CreateSwapChainForHwnd(g.d, hw, &s, 0, 0, &sc)); g.f->MakeWindowAssociation(hw, DXGI_MWA_NO_ALT_ENTER);
  ShowWindow(hw, SW_SHOWNOACTIVATE); SetWindowPos(hw, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
  const int N = 8; ID3D11Query *dj[N], *a[N], *b[N]; LONG segOf[N]; for (int i = 0; i < N; i++) { D3D11_QUERY_DESC q{D3D11_QUERY_TIMESTAMP_DISJOINT, 0}; OK(g.d->CreateQuery(&q, &dj[i])); q.Query = D3D11_QUERY_TIMESTAMP; OK(g.d->CreateQuery(&q, &a[i])); OK(g.d->CreateQuery(&q, &b[i])); segOf[i] = -1; }
  double last = now(), prev = 0, calT = now(), gpuSum = 0; int gpuN = 0; UINT n = 60; LONG seg = -1;
  for (UINT64 k = 0; !sh->stop; k++) {
    pump(); int i = k % N;
    if (segOf[i] != -1) { D3D11_QUERY_DATA_TIMESTAMP_DISJOINT q; UINT64 x, y; while (g.c->GetData(dj[i], &q, sizeof q, 0) == S_FALSE) YieldProcessor(); g.c->GetData(a[i], &x, 8, 0); g.c->GetData(b[i], &y, 8, 0);
      if (!q.Disjoint) { double ms = (y - x) * 1000.0 / q.Frequency; if (segOf[i] > 0) sh->s[segOf[i]].gpu += ms; else { gpuSum += ms; gpuN++; } } }
    LONG at = sh->seg; segOf[i] = at;
    auto* v = g.target(sc, w, h); if (!v) return die("game target", 0);
    g.c->Begin(dj[i]); g.c->End(a[i]); g.c->OMSetBlendState(0, 0, ~0u); C q{(float)fmod(now() / 1000, 10), n, {(float)w, (float)h}, {0, 0, (float)w, (float)h}, {}}; g.quad(q, g.load); g.c->End(b[i]); g.c->End(dj[i]);
    v->Release(); HRESULT r = sc->Present(0, DXGI_PRESENT_ALLOW_TEARING); if (FAILED(r)) return die("game present", r);
    double t = now(), dt = t - last; last = t;
    if (at != seg) { seg = at; prev = 0; } else if (at > 0) { auto& o = sh->s[at]; o.ms += dt; o.frames++; if (prev > 0 && (dt > prev * 1.25 || dt < prev / 1.25)) o.jump++; prev = dt; }
    if (!sh->gameReady && gpuN >= 40) { double ms = gpuSum / gpuN; gpuSum = gpuN = 0; if (fabs(ms - sh->target) < sh->target * 0.03 || t - calT > 15000) { sh->iters = n; InterlockedExchange(&sh->gameReady, 1); } else n = (UINT)std::clamp(n * sh->target / std::max(ms, 0.01), 1.0, 20000.0); }
  }
  return 0;
}

// what: r = redraw the picture, m = move a finished one; the picture: full, strip (the widgets' row), or 6 tiles; half: half resolution.
struct V { const char* name; const char* what; char act; int pic; int hz; bool half, dirty, oldWin, smallWin; };
static const V VS[] = {
  {"still-full",     "window there, nothing updates",                                   'n', 0, 120, 0, 0, 0, 0},
  {"still-old",      "the same, with the window kind our app uses now",                 'n', 0, 120, 0, 0, 1, 0},
  {"redraw-old",     "redraw full screen, our window kind (closest to the app today)",  'r', 0, 120, 0, 0, 1, 0},
  {"redraw-full",    "redraw full screen, lighter window kind",                         'r', 0, 120, 0, 0, 0, 0},
  {"redraw-dirty",   "redraw full screen, only the widgets' row marked as changed",     'r', 0, 120, 0, 1, 0, 0},
  {"redraw-half",    "redraw full screen at half resolution, stretched",                'r', 0, 120, 1, 0, 0, 0},
  {"redraw-strip",   "redraw a picture the size of the widgets' row",                   'r', 1, 120, 0, 0, 0, 0},
  {"redraw-strip-w", "the same in a window of that size",                               'r', 1, 120, 0, 0, 0, 1},
  {"move-full",      "Windows turns a finished full-screen picture",                    'm', 0, 120, 0, 0, 0, 0},
  {"move-strip",     "Windows turns a finished picture of the widgets' row",            'm', 1, 120, 0, 0, 0, 0},
  {"move-tiles",     "Windows turns six finished small pictures",                       'm', 2, 120, 0, 0, 0, 0},
  {"move-strip-old", "turned by Windows, our window kind",                              'm', 1, 120, 0, 0, 1, 0},
  {"redraw-old-60",  "as today, 60 a second",                                           'r', 0, 60, 0, 0, 1, 0},
  {"redraw-old-80",  "as today, 80 a second",                                           'r', 0, 80, 0, 0, 1, 0},
  {"move-strip-80",  "Windows turns the row, 80 a second",                              'm', 1, 80, 0, 0, 0, 0},
  {"move-strip-60",  "Windows turns the row, 60 a second",                              'm', 1, 60, 0, 0, 0, 0},
  {"move-strip-240", "Windows turns the row, 240 a second",                             'm', 1, 240, 0, 0, 0, 0},
};
static int overlay(const char* name) {
  const V* v = 0; for (auto& x : VS) if (!strcmp(x.name, name)) v = &x; if (!v) return die(name, 0);
  int W = mon.right - mon.left, H = mon.bottom - mon.top, rowY = H * 2 / 3, rowH = H / 6, rowX = W / 5, rowW = W * 3 / 5;
  Gpu g; if (g.init()) return 1;
  DWORD ex = WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT | WS_EX_LAYERED | (v->oldWin ? 0 : WS_EX_NOREDIRECTIONBITMAP);
  RECT r{mon.left, mon.top, mon.right, mon.bottom}; if (v->smallWin) r = {mon.left + rowX, mon.top + rowY, mon.left + rowX + rowW, mon.top + rowY + rowH};
  HWND hw = win(L"CostBenchOverlay", ex, r.left, r.top, r.right - r.left, r.bottom - r.top); SetLayeredWindowAttributes(hw, 0, 255, LWA_ALPHA);
  if (v->oldWin) { HRGN rg = CreateRectRgn(0, 0, -1, -1); DWM_BLURBEHIND b{DWM_BB_ENABLE | DWM_BB_BLURREGION, 1, rg, 0}; DwmEnableBlurBehindWindow(hw, &b); DeleteObject(rg); }
  IDCompositionDesktopDevice* dc; OK(DCompositionCreateDevice2(g.xd, __uuidof(IDCompositionDesktopDevice), (void**)&dc));
  IDCompositionTarget* tg; OK(dc->CreateTargetForHwnd(hw, TRUE, &tg));
  IDCompositionVisual2* root; OK(dc->CreateVisual(&root)); OK(tg->SetRoot(root));
  IDCompositionMatrixTransform3D* mt = 0; if (v->act == 'm') { OK(dc->CreateMatrixTransform3D(&mt)); OK(root->SetEffect(mt)); }
  struct P { int x, y, w, h; IDXGISwapChain1* s; }; std::vector<P> ps;
  if (v->pic == 0) ps.push_back({0, 0, W, H, 0}); else if (v->pic == 1) ps.push_back({rowX, rowY, rowW, rowH, 0}); else for (int i = 0; i < 6; i++) ps.push_back({rowX + i * rowW / 6, rowY, rowW / 8, rowH, 0});
  int dv = v->half ? 2 : 1;
  for (auto& p : ps) {
    DXGI_SWAP_CHAIN_DESC1 s{}; s.Width = p.w / dv; s.Height = p.h / dv; s.Format = DXGI_FORMAT_B8G8R8A8_UNORM; s.SampleDesc.Count = 1; s.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT; s.BufferCount = 2; s.SwapEffect = DXGI_SWAP_EFFECT_FLIP_SEQUENTIAL; s.AlphaMode = DXGI_ALPHA_MODE_PREMULTIPLIED;
    OK(g.f->CreateSwapChainForComposition(g.d, &s, 0, &p.s)); IDCompositionVisual2* vi; OK(dc->CreateVisual(&vi)); OK(vi->SetContent(p.s)); OK(vi->SetOffsetX(v->smallWin ? 0.f : (float)p.x)); OK(vi->SetOffsetY(v->smallWin ? 0.f : (float)p.y));
    if (v->half) { D2D_MATRIX_3X2_F m{}; m.m11 = m.m22 = 2; OK(vi->SetTransform(m)); }
    OK(root->AddVisual(vi, FALSE, 0));
  }
  auto draw = [&](double a) -> HRESULT { for (auto& p : ps) { int w = p.w / dv, h = p.h / dv; auto* t = g.target(p.s, w, h); if (!t) return E_FAIL; float z[4]{}; g.c->ClearRenderTargetView(t, z); g.c->OMSetBlendState(g.bl, 0, ~0u);
      float dx = (float)(sin(a) * 40) / dv;
      for (int i = 0; i < 6; i++) { C q{0, 0, {(float)w, (float)h}, {}, {0.2f, 0.8f, 1, 0.8f}}; if (v->pic == 2 && i) break; if (v->pic == 2) { q.box[2] = (float)w; q.box[3] = (float)h; } else { float sx = v->pic ? 0.f : (float)rowX, sy = v->pic ? 0.f : (float)rowY; q.box[0] = (sx + i * rowW / 6) / dv + dx; q.box[1] = sy / dv; q.box[2] = rowW / 8.f / dv; q.box[3] = (float)rowH / dv; } g.quad(q, g.flat); }
      if (sh->probe && v->pic == 0) { static UINT num = 0; num++; for (int i = 0; i < 13; i++) { C q{0, 0, {(float)w, (float)h}, {(64.f + i * 24) / dv, 64.f / dv, 24.f / dv, 24.f / dv}, {}}; float on = i == 0 || (num >> (i - 1) & 1) ? 1.f : 0.f; q.col[0] = q.col[1] = q.col[2] = on; q.col[3] = 1; g.quad(q, g.solid); } }
      t->Release(); DXGI_PRESENT_PARAMETERS pp{}; RECT d{(LONG)(rowX - 60) / dv, rowY / dv, (rowX + rowW + 60) / dv, (rowY + rowH) / dv}; static int n = 0; if (v->dirty && n++ > 3) { pp.DirtyRectsCount = 1; pp.pDirtyRects = &d; }
      HRESULT q = p.s->Present1(0, 0, &pp); if (FAILED(q)) return q; } return S_OK; };
  for (int i = 0; i < 2; i++) OK(draw(0)); OK(dc->Commit());
  timeBeginPeriod(1); HANDLE tm = CreateWaitableTimerExW(0, 0, 2 /*high resolution*/, TIMER_ALL_ACCESS);
  InterlockedExchange(&sh->overlayReady, 1); bool shown = false; double next = now();
  while (!sh->stop) {
    pump(); bool on = sh->on;
    if (on != shown) { shown = on; ShowWindow(hw, on ? SW_SHOWNOACTIVATE : SW_HIDE); if (on) SetWindowPos(hw, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE); next = now(); }
    if (!on || v->act == 'n') { Sleep(5); continue; }
    static int odd = 0; odd ^= 1; next += sh->pair ? (odd ? 6.0 : 10.6) : 1000.0 / (sh->probe ? sh->probe : v->hz); double left = next - now(); if (left < -50) next = now();
    if (left > 0.2 && tm) { LARGE_INTEGER d; d.QuadPart = -(LONGLONG)(left * 10000); SetWaitableTimer(tm, &d, 0, 0, 0, 0); WaitForSingleObject(tm, 100); }
    double a = now() / 1000 * 1.5; LONG at = sh->seg;
    if (v->act == 'r') OK(draw(a)) else {
      // The page's own matrix: a turn about the screen's middle with real perspective (row vectors here).
      float y = (float)(sin(a) * 0.2), f = H / 2.f / 0.67f, cx = W / 2.f, cy = H / 2.f, c = cosf(y), s = sinf(y);
      // column form: x' = (c*(x-cx) + s*f), w' = (-s*(x-cx) + c*f)/f
      float m[4][4] = {{c - s / f * cx, -s / f * cy, 0, -s / f}, {0, 1, 0, 0}, {0, 0, 1, 0}, {0, 0, 0, 1}};
      float tx = -c * cx + s * f, tw = (s * cx + c * f) / f; m[3][0] = tx + tw * cx; m[3][1] = -cy + tw * cy; m[3][3] = tw;
      D3DMATRIX dm; memcpy(&dm, m, sizeof m); OK(mt->SetMatrix(*(const D3DMATRIX*)&dm)); OK(dc->Commit());
    }
    if (at > 0) InterlockedIncrement(&sh->s[at].ups);
  }
  return 0;
}

static bool running(const wchar_t* n) { HANDLE s = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0); PROCESSENTRY32W e{}; e.dwSize = sizeof e; bool y = false; for (BOOL b = Process32FirstW(s, &e); b; b = Process32NextW(s, &e)) if (!lstrcmpiW(e.szExeFile, n)) y = true; CloseHandle(s); return y; }
static HANDLE spawn(const std::string& a) {
  char me[MAX_PATH]; GetModuleFileNameA(0, me, MAX_PATH); std::string c = "\"" + std::string(me) + "\" " + a; STARTUPINFOA si{}; si.cb = sizeof si; PROCESS_INFORMATION pi{};
  if (!CreateProcessA(0, c.data(), 0, 0, 0, CREATE_NO_WINDOW, 0, 0, &si, &pi)) return 0; CloseHandle(pi.hThread); return pi.hProcess;
}
// Which numbered pictures really reach the main display: reads 13 small squares off the finished screen (Desktop Duplication).
static int probe() {
  Gpu g; if (g.init()) return 1; IDXGIAdapter* a; OK(g.xd->GetAdapter(&a)); IDXGIOutput* o = 0; IDXGIOutput1* o1 = 0;
  for (UINT i = 0; a->EnumOutputs(i, &o) == S_OK; i++) { DXGI_OUTPUT_DESC d; o->GetDesc(&d); if (d.DesktopCoordinates.left == mon.left && d.DesktopCoordinates.top == mon.top) { o->QueryInterface(__uuidof(IDXGIOutput1), (void**)&o1); break; } }
  if (!o1) return die("output", 0); IDXGIOutputDuplication* du; OK(o1->DuplicateOutput(g.d, &du)); ID3D11Texture2D* st = 0;
  FILE* f = fopen("CostBench-shown.csv", "w"); fprintf(f, "rate,pairs,ms,picture\n"); InterlockedExchange(&sh->probeReady, 1);
  while (!sh->stop) {
    DXGI_OUTDUPL_FRAME_INFO in; IDXGIResource* rs = 0; HRESULT h = du->AcquireNextFrame(50, &in, &rs); if (h == DXGI_ERROR_WAIT_TIMEOUT) continue; if (FAILED(h)) return die("AcquireNextFrame", h);
    if (in.LastPresentTime.QuadPart && sh->seg > 0) {
      ID3D11Texture2D* t; rs->QueryInterface(__uuidof(ID3D11Texture2D), (void**)&t); if (!st) { D3D11_TEXTURE2D_DESC d; t->GetDesc(&d); d.Width = 312; d.Height = 1; d.MipLevels = d.ArraySize = 1; d.Usage = D3D11_USAGE_STAGING; d.BindFlags = 0; d.CPUAccessFlags = D3D11_CPU_ACCESS_READ; d.MiscFlags = 0; OK(g.d->CreateTexture2D(&d, 0, &st)); }
      D3D11_BOX b{64, 76, 0, 64 + 312, 77, 1}; g.c->CopySubresourceRegion(st, 0, 0, 0, 0, t, 0, &b); t->Release(); D3D11_MAPPED_SUBRESOURCE m; OK(g.c->Map(st, 0, D3D11_MAP_READ, 0, &m));
      int num = 0; BYTE* px = (BYTE*)m.pData; bool there = px[12 * 4 + 1] > 128; for (int i = 1; i < 13; i++) if (px[(12 + i * 24) * 4 + 1] > 128) num |= 1 << (i - 1); g.c->Unmap(st, 0);
      LARGE_INTEGER q; QueryPerformanceFrequency(&q); if (there) fprintf(f, "%ld,%ld,%.3f,%d\n", sh->probe, sh->pair, in.LastPresentTime.QuadPart * 1000.0 / q.QuadPart, num);
    }
    if (rs) rs->Release(); du->ReleaseFrame();
  }
  fclose(f); return 0;
}

static bool busy() { QUERY_USER_NOTIFICATION_STATE q = QUNS_ACCEPTS_NOTIFICATIONS; SHQueryUserNotificationState(&q); return q == QUNS_BUSY || q == QUNS_RUNNING_D3D_FULL_SCREEN || q == QUNS_PRESENTATION_MODE || running(L"StarCitizen.exe") || running(L"obs64.exe"); }
static DWORD input0; static bool touched() { LASTINPUTINFO l{sizeof l, 0}; GetLastInputInfo(&l); return l.dwTime != input0; }
static bool nap(int ms) { static double look = 0; for (double e = now() + ms; now() < e;) { if (touched() || sh->fail) return false; if (now() - look > 1000) { look = now(); if (running(L"StarCitizen.exe")) return false; } Sleep(20); } return true; }

int main(int c, char** v) {
  SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
  char me[MAX_PATH]; GetModuleFileNameA(0, me, MAX_PATH); *strrchr(me, '\\') = 0; SetCurrentDirectoryA(me);
  HMONITOR m = MonitorFromPoint({0, 0}, MONITOR_DEFAULTTOPRIMARY); MONITORINFO mi{}; mi.cbSize = sizeof mi; GetMonitorInfoW(m, &mi); mon = mi.rcMonitor;
  if (c > 1 && !strcmp(v[1], "game")) return openShared(false) ? game() : 1;
  if (c > 2 && !strcmp(v[1], "overlay")) return openShared(false) ? overlay(v[2]) : 1;
  if (c > 1 && !strcmp(v[1], "probe")) return openShared(false) ? probe() : 1;
  bool quick = false, shown = false; std::string only; double target = 4.9; int idle = 300, wait = 0;
  for (int i = 1; i < c; i++) { if (!strcmp(v[i], "quick")) quick = true; if (!strcmp(v[i], "shown")) shown = true; if (!strncmp(v[i], "only=", 5)) only = "," + std::string(v[i] + 5) + ","; if (!strncmp(v[i], "ms=", 3)) target = atof(v[i] + 3); if (!strncmp(v[i], "idle=", 5)) idle = atoi(v[i] + 5); if (!strncmp(v[i], "wait=", 5)) wait = atoi(v[i] + 5); }
  // wait=N: look twice a minute for up to N minutes for a PC nobody is using.
  for (double end = now() + wait * 60000.0;;) {
    LASTINPUTINFO l{sizeof l, 0}; GetLastInputInfo(&l); input0 = l.dwTime;
    const char* no = idle && busy() ? "Star Citizen, OBS or another full-screen program is open" : GetTickCount() - input0 < (DWORD)idle * 1000 ? "the PC is in use" : 0;
    if (!no) break; if (now() >= end) { printf("NOT RUN: %s.\n", no); return 2; } Sleep(30000);
  }
  if (!openShared(true)) return 1; SetThreadExecutionState(ES_CONTINUOUS | ES_DISPLAY_REQUIRED | ES_SYSTEM_REQUIRED);
  FILE* csv = fopen(shown ? "CostBench-shown-steps.csv" : "CostBench.csv", "w"); fprintf(csv, "variant,pair,state,frames,fps,frame_ms,gpu_ms,jumps_s,updates_s\n");
  FILE* txt = fopen(shown ? "CostBench-shown.txt" : "CostBench.txt", "w"); auto say = [&](const char* f, auto... a) { printf(f, a...); fprintf(txt, f, a...); fflush(stdout); fflush(txt); };
  say("CostBench, %ld x %ld, target %.1f ms a frame\n%-16s %7s %7s %8s %16s %7s %7s  %s\n", mon.right - mon.left, mon.bottom - mon.top, target, "variant", "off fps", "on fps", "cost ms", "pairs", "upd/s", "jumps/s", "what");
  int pairs = quick ? 1 : 4, len = quick ? 1000 : 2000, settle = quick ? 150 : 350, code = 0; LONG seg = 0;
  sh->target = target; HANDLE gp = spawn("game"); double t0 = now(); while (gp && !sh->gameReady && !sh->fail && now() - t0 < 25000 && !touched()) Sleep(20);
  if (!gp || sh->fail || !sh->gameReady) { say("STOPPED: the stand-in game didn't start, or the PC was used.\n"); code = 4; }
  else say("load set: %ld steps\n", sh->iters);
  // shown: 120 a second, uneven pairs as our app draws, 80 and 60. Which pictures reach the screen?
  if (shown && !code) {
    sh->probe = 120; HANDLE ov = spawn("overlay redraw-old"), pr = spawn("probe"); t0 = now(); while ((!sh->overlayReady || !sh->probeReady) && !sh->fail && now() - t0 < 8000) Sleep(10);
    int rates[][2] = {{120, 0}, {120, 1}, {80, 0}, {60, 0}, {120, 0}, {120, 1}};
    for (auto& k : rates) { if (sh->fail) code = 5; if (code) break; sh->seg = 0; sh->probe = k[0]; sh->pair = k[1]; sh->on = 1; if (!nap(400)) { code = 5; break; } sh->seg = ++seg; if (!nap(quick ? 1000 : 5000)) code = 5; sh->seg = 0; Sleep(30);
      auto& s = sh->s[seg]; say("%d a second%s: drawn %.1f, game fps %.1f\n", k[0], k[1] ? " in uneven pairs" : "", s.ups * 1000 / s.ms, s.frames * 1000 / s.ms); }
    sh->on = 0; sh->stop = 1; WaitForSingleObject(pr, 2000); TerminateProcess(pr, 0); TerminateProcess(ov, 0);
  }
  for (auto& x : VS) {
    if (code || shown) break; if (!only.empty() && only.find("," + std::string(x.name) + ",") == std::string::npos) continue;
    sh->stop = 0; sh->overlayReady = 0; sh->on = 0; sh->seg = 0;
    HANDLE job = spawn(std::string("overlay ") + x.name); t0 = now(); while (!sh->overlayReady && !sh->fail && now() - t0 < 8000) Sleep(10);
    if (sh->fail || !sh->overlayReady) { say("%-16s failed, see CostBench-error.txt\n", x.name); sh->fail = 0; TerminateProcess(job, 1); continue; }
    std::vector<double> d; double off = 0, on = 0, ups = 0, ju = 0;
    for (int p = 0; p < pairs * 2 + 1 && !code; p++) {   // off, on, off, on ... off: each on is held against the off before and after it
      bool o = p & 1; sh->seg = 0; sh->on = o; if (!nap(settle)) { code = 5; break; } sh->seg = ++seg; if (!nap(len)) { code = 5; break; } sh->seg = 0; Sleep(30);
      auto& s = sh->s[seg]; double ms = s.ms / std::max(1L, s.frames); fprintf(csv, "%s,%d,%s,%ld,%.2f,%.4f,%.4f,%.1f,%.1f\n", x.name, p / 2, o ? "on" : "off", s.frames, 1000 / ms, ms, s.gpu / std::max(1L, s.frames), s.jump * 1000 / s.ms, s.ups * 1000 / s.ms); fflush(csv);
      if (o) { on += ms / pairs; ups += s.ups * 1000 / s.ms / pairs; ju += s.jump * 1000 / s.ms / pairs; } else off += ms / (pairs + 1);
    }
    if (!code) { for (int p = 0; p < pairs; p++) { auto q = [&](int i) { auto& s = sh->s[seg - pairs * 2 + i]; return s.ms / s.frames; }; d.push_back(q(p * 2 + 1) - (q(p * 2) + q(p * 2 + 2)) / 2); }
      double a = 0; for (double z : d) a += z / d.size(); say("%-16s %7.1f %7.1f %8.3f %7.3f to %5.3f %7.1f %7.1f  %s\n", x.name, 1000 / off, 1000 / on, a, *std::min_element(d.begin(), d.end()), *std::max_element(d.begin(), d.end()), ups, ju, x.what); }
    TerminateProcess(job, 0); WaitForSingleObject(job, 2000); CloseHandle(job); Sleep(100);
  }
  if (code == 5) say(touched() ? "STOPPED: the PC was used.\n" : "STOPPED: a part failed or the game was opened.\n");
  sh->stop = 1; if (gp && WaitForSingleObject(gp, 2000) != WAIT_OBJECT_0) TerminateProcess(gp, 0);
  say("done, code %d\n", code); return code;
}
