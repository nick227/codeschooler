"""Send real browser zoom keys on the acceptance script's dedicated X11 display.

Uses installed system X11/XTest libraries; adds no application dependency.
Arguments: keysym window-id [physical-window-width physical-window-height],
or click window-id screen-x screen-y. The display must be dedicated to this run.
"""
import ctypes
import os
import sys
import time

x11 = ctypes.CDLL('libX11.so.6')
xtest = ctypes.CDLL('libXtst.so.6')
x11.XOpenDisplay.argtypes = [ctypes.c_char_p]
x11.XOpenDisplay.restype = ctypes.c_void_p
x11.XStringToKeysym.argtypes = [ctypes.c_char_p]
x11.XStringToKeysym.restype = ctypes.c_ulong
x11.XKeysymToKeycode.argtypes = [ctypes.c_void_p, ctypes.c_ulong]
x11.XKeysymToKeycode.restype = ctypes.c_uint
x11.XSetInputFocus.argtypes = [ctypes.c_void_p, ctypes.c_ulong, ctypes.c_int, ctypes.c_ulong]
x11.XResizeWindow.argtypes = [ctypes.c_void_p, ctypes.c_ulong, ctypes.c_uint, ctypes.c_uint]
x11.XMoveWindow.argtypes = [ctypes.c_void_p, ctypes.c_ulong, ctypes.c_int, ctypes.c_int]
x11.XFlush.argtypes = [ctypes.c_void_p]
x11.XCloseDisplay.argtypes = [ctypes.c_void_p]
xtest.XTestFakeKeyEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_int, ctypes.c_ulong]
display = x11.XOpenDisplay(os.environ['DISPLAY'].encode())
assert display, 'Cannot open dedicated X11 display'


def key(name, pressed):
    code = x11.XKeysymToKeycode(display, x11.XStringToKeysym(name.encode()))
    assert code, f'Unknown key {name}'
    xtest.XTestFakeKeyEvent(display, code, pressed, 0)


try:
    window = int(sys.argv[2], 0)
    x11.XSetInputFocus(display, window, 2, 0)
    if sys.argv[1] == 'click':
        xtest.XTestFakeMotionEvent.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_ulong]
        xtest.XTestFakeButtonEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_int, ctypes.c_ulong]
        xtest.XTestFakeMotionEvent(display, -1, int(sys.argv[3]), int(sys.argv[4]), 0)
        xtest.XTestFakeButtonEvent(display, 1, True, 0)
        xtest.XTestFakeButtonEvent(display, 1, False, 0)
        x11.XFlush(display)
        time.sleep(0.12)
        sys.exit(0)
    if len(sys.argv) == 5:
        x11.XMoveWindow(display, window, 0, 0)
        x11.XResizeWindow(display, window, int(sys.argv[3]), int(sys.argv[4]))
        x11.XFlush(display)
        time.sleep(0.2)
    key('Control_L', True)
    key(sys.argv[1], True)
    key(sys.argv[1], False)
    key('Control_L', False)
    x11.XFlush(display)
    time.sleep(0.12)
finally:
    x11.XCloseDisplay(display)
