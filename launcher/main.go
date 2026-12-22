//go:build windows

// Окно Windows для «Самосвета»: игра вшита в exe и показывается через WebView2.
package main

import (
	_ "embed"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/jchv/go-webview2"
	"github.com/jchv/go-webview2/webviewloader"
)

//go:embed index.html
var page []byte

const addr = "127.0.0.1:47826" // порт постоянный: к адресу привязано сохранение мира
const url = "http://" + addr + "/"

func main() {
	runtime.LockOSThread()
	var seen atomic.Int64
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		message("Не удалось открыть порт 47826.\nСкорее всего, игра уже запущена.")
		return
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/alive", func(w http.ResponseWriter, r *http.Request) { seen.Store(time.Now().Unix()); w.WriteHeader(204) })
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr {
			http.Error(w, "forbidden", 403)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(page)
	})
	go http.Serve(ln, mux)

	base, err := os.UserConfigDir()
	if err != nil {
		base = os.TempDir()
	}
	// Проверяем заранее: без установленного WebView2 библиотека молча завершает процесс.
	var w webview2.WebView
	if v, err := webviewloader.GetInstalledVersion(); err == nil && v != "" {
		w = webview2.NewWithOptions(webview2.WebViewOptions{
			AutoFocus:     true,
			DataPath:      filepath.Join(base, "Samosvet"),
			WindowOptions: webview2.WindowOptions{Title: "Самосвет", Width: 1280, Height: 760, Center: true, IconId: 1},
		})
	}
	if w != nil {
		syscall.NewLazyDLL("user32.dll").NewProc("ShowWindow").Call(uintptr(w.Window()), 3) // развернуть
		w.Navigate(url)
		w.Run()
		w.Destroy()
		return
	}
	// Нет WebView2 — открываем обычный браузер и живём, пока открыта вкладка.
	if exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start() != nil {
		message("Откройте в браузере: " + url)
	}
	seen.Store(time.Now().Unix())
	for time.Now().Unix()-seen.Load() < 150 {
		time.Sleep(5 * time.Second)
	}
}

func message(s string) {
	t, _ := syscall.UTF16PtrFromString(s)
	c, _ := syscall.UTF16PtrFromString("Самосвет")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, ptr(t), ptr(c), 0x40)
}
