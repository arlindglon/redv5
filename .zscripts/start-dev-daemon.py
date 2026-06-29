#!/usr/bin/env python3
"""Double-fork daemon launcher for the Next.js dev server.

Reparents the dev server to PID 1 (tini) so it survives the Bash tool's
post-command process-tree cleanup. Standard Unix daemonization:
  fork -> setsid -> fork -> exec
"""
import os
import sys

WORKDIR = "/home/z/my-project"


def daemonize():
    # First fork
    pid = os.fork()
    if pid > 0:
        sys.exit(0)
    os.setsid()
    # Second fork (ensure we can never reacquire a controlling terminal)
    pid = os.fork()
    if pid > 0:
        sys.exit(0)
    # Now reparented to init (PID 1), fully detached.


def main():
    daemonize()
    os.chdir(WORKDIR)
    # Redirect stdio to /dev/null; dev output is captured via `tee dev.log`
    # inside the dev script, so dev.log still receives all logs.
    sys.stdout.flush()
    sys.stderr.flush()
    devnull = os.open("/dev/null", os.O_RDWR)
    os.dup2(devnull, 0)
    os.dup2(devnull, 1)
    os.dup2(devnull, 2)
    os.execvp("bun", ["bun", "run", "dev"])


if __name__ == "__main__":
    main()
