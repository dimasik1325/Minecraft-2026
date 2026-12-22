//go:build windows

package main

import "unsafe"

func ptr(p *uint16) uintptr { return uintptr(unsafe.Pointer(p)) }
