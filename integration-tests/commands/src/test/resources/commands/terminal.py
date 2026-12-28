"""Runs a script in a terminal of its own, because az asks questions only there. The answers come from the input."""
import pty
import sys

sys.exit(pty.spawn(["bash", "-e", sys.argv[1]]) >> 8)
