#!/usr/bin/env python3
"""Cone dodge for a 16x2 I2C LCD (PCF8574 at 0x27).

Top row: the cone, sitting still so you can see where it will land.
Bottom row: your car.

  W  speed up
  S  left
  D  right
  Q  quit

When the cone drops onto your row, be somewhere else.
"""

import random
import select
import sys
import termios
import time
import tty

from RPLCD.i2c import CharLCD

COLS = 16
CAR = "(-.-)/"
CONE = "/|\\"
CAR_W = len(CAR)
CONE_W = len(CONE)
MAX_SPEED = 5
# how long the cone sits on the top row before it drops
WARN = [0, 1.15, 0.95, 0.78, 0.62, 0.48]


def hits(car_x, cone_x):
    car = range(car_x, car_x + CAR_W)
    cone = range(cone_x, cone_x + CONE_W)
    return min(car.stop, cone.stop) > max(car.start, cone.start)


class Game:
    def __init__(self):
        self.lcd = CharLCD("PCF8574", 0x27, cols=16, rows=2)
        self.fd = sys.stdin.fileno()
        self.old = termios.tcgetattr(self.fd)
        tty.setcbreak(self.fd)
        self.reset()

    def reset(self):
        self.car_x = 5
        self.cone_x = random.randint(0, COLS - CONE_W)
        self.speed = 1
        self.score = 0
        self.phase = "warn"  # warn -> drop
        self.alive = True
        self.due = time.monotonic() + WARN[self.speed]

    def close(self):
        termios.tcsetattr(self.fd, termios.TCSADRAIN, self.old)
        try:
            self.lcd.clear()
            self.lcd.write_string("bye")
            self.lcd.close()
        except Exception:
            pass

    def keys(self):
        out = []
        while True:
            if not select.select([sys.stdin], [], [], 0)[0]:
                break
            ch = sys.stdin.read(1)
            if ch == "\x1b":
                if select.select([sys.stdin], [], [], 0.02)[0]:
                    nxt = sys.stdin.read(1)
                    if nxt == "[" and select.select([sys.stdin], [], [], 0.02)[0]:
                        ch = {"D": "s", "C": "d", "A": "w"}.get(sys.stdin.read(1), "")
                    else:
                        ch = ""
                else:
                    ch = ""
            if ch:
                out.append(ch.lower())
        return out

    def line(self, row, text):
        self.lcd.cursor_pos = (row, 0)
        self.lcd.write_string(text[:COLS].ljust(COLS))

    def scene(self, cone_on_bottom=False):
        top = [" "] * COLS
        bot = [" "] * COLS
        if self.cone_x is not None and not cone_on_bottom:
            for i, g in enumerate(CONE):
                top[self.cone_x + i] = g
        for i, g in enumerate(CAR):
            bot[self.car_x + i] = g
        if cone_on_bottom and self.cone_x is not None:
            for i, g in enumerate(CONE):
                p = self.cone_x + i
                if 0 <= p < COLS:
                    bot[p] = g
        # speed + score tucked into whichever side of the top row is empty
        tag = f"{self.speed}:{self.score}"
        if self.cone_x is None or self.cone_x >= len(tag) + 1:
            for i, g in enumerate(tag):
                if top[i] == " ":
                    top[i] = g
        elif self.cone_x + CONE_W <= COLS - len(tag):
            for i, g in enumerate(tag):
                top[COLS - len(tag) + i] = g
        self.line(0, "".join(top))
        self.line(1, "".join(bot))

    def steer(self, ch):
        if ch == "s":
            self.car_x = max(0, self.car_x - 1)
        elif ch == "d":
            self.car_x = min(COLS - CAR_W, self.car_x + 1)
        elif ch == "w" and self.speed < MAX_SPEED:
            self.speed += 1

    def drop(self):
        if hits(self.car_x, self.cone_x):
            self.alive = False
            self.scene(cone_on_bottom=True)
            self.line(0, f"CRASH {self.score:05d}")
            return
        self.score += 5 * self.speed
        self.scene(cone_on_bottom=True)
        time.sleep(0.18)
        self.cone_x = random.randint(0, COLS - CONE_W)
        self.phase = "warn"
        self.due = time.monotonic() + WARN[self.speed]
        self.scene()

    def run(self):
        self.lcd.clear()
        self.line(0, "W FAST  S<  D>")
        self.line(1, "DODGE THE CONES")
        time.sleep(1.3)
        self.scene()
        while True:
            for ch in self.keys():
                if ch == "q":
                    return
                if not self.alive:
                    self.reset()
                    self.scene()
                    continue
                self.steer(ch)
                self.scene()
            if self.alive and time.monotonic() >= self.due:
                self.drop()
            time.sleep(0.02)


def main():
    game = Game()
    try:
        game.run()
    finally:
        game.close()


if __name__ == "__main__":
    main()
