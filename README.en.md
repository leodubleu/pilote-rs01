# Pilobrik

[Français](README.md)

Drive a CaDA RS.01 brick car (C51094W) over Bluetooth from a Mac or a Windows PC, with the keyboard or a
gamepad, in a 3D view. Without the car, everything also works in simulation. In French or English.

![The app menu](captures/en/menu.jpg)

## What the app does

- **Drive the real car**: four speed modes, keyboard or gamepad, connects in about 3 seconds.
- **Program** routes by stacking blocks, simulate them, then run them on the car.
- **Create your own tracks**: draw with the mouse, add cones, barriers and tyres.
- **Lap timer, best laps and a ghost** of your best lap, in simulation.
- **Garage**: five brick bodies, colours and a number.
- **Three places**: race track, house, marked floor. And sounds.

| Program | Create a track | Garage |
|---|---|---|
| ![Blocks and the planned path](captures/en/programmer.jpg) | ![The track editor](captures/en/circuits.jpg) | ![Choosing the body](captures/en/garage.jpg) |

## Install

Download the file for your system from the
[releases page](https://github.com/leodubleu/pilote-rs01/releases/latest), then open the ZIP.

| System | File | On first launch |
|---|---|---|
| Windows 10 or 11 | `Pilobrik-windows.zip` | "More info", then "Run anyway" |
| Mac with Apple silicon, macOS 13.3 or later | `Pilobrik-mac.zip` | try to open it, then System Settings > Privacy & Security > "Open Anyway" |

The warning appears because the apps are not signed by a registered developer.

### Build it yourself on a Mac

You need Apple's tools (`xcode-select --install`) and [Rust](https://rustup.rs) 1.88 or later.

```bash
git clone https://github.com/leodubleu/pilote-rs01.git
cd pilote-rs01/rs01-rust
bash construire.sh
```

The first build takes a few minutes. The script creates `Pilobrik.app` and opens it.

### Build it yourself on Windows

You need Rust and Visual Studio's "C++ Build Tools".

```bash
git clone https://github.com/leodubleu/pilote-rs01.git
cd pilote-rs01/rs01-rust
cargo run --release --locked
```

## First run with the car

1. Close the CaDA app on the phone and turn off the remote: the car only listens to one driver.
2. Turn the car on near the computer, wheels off the ground.
3. Click "Connect the car" and accept the Mac's Bluetooth request. Do not pair anything in the computer's
   settings.

| Key | Action |
|---|---|
| WASD or arrows | drive |
| Space | stop |
| 1 to 4 | Beginner, City, Sport, Race mode |
| M, P, E, G | menu, program, tracks, garage |
| C, R, L | camera, back to the start, on-screen headlights |
| F, N | ghost, sounds |
| Esc | back |

The language can be changed in Settings. The [detailed guide](rs01-rust/README.md) is in French.

## If it does not work

- **Car not recognised**: only cars that talk like the RS.01 work. Export the log in Settings > Debugging.
- **Car not found**: turn it off and on again, bring it closer, and check that the phone app is closed.
- **Bluetooth off**: turn it on in the computer's settings, then try again.
- **Bluetooth blocked on a Mac**: System Settings > Privacy & Security > Bluetooth, allow Pilobrik.
- **"Windows cannot transmit"**: Bluetooth is off, or the adapter cannot broadcast over Bluetooth LE.
- **It does not move**: steps 1 to 3 are too weak to move it. If step 4 is no longer enough, change the batteries.
- **Directions swapped, or it pulls to one side**: Settings.

## What has been tested

| | Status |
|---|---|
| Rust app on a Mac, with the real car | tested |
| Rust app on Windows 11, with the real car | tested |
| Python version on a Mac, with the real car | tested |
| Python version on Windows | not tested |
| A real gamepad | not tested yet, only a simulated one |
| Other CaDA cars | not tested; only those that talk like the RS.01 can answer |

## Limits and safety

- The car reports neither its speed nor its position: the screen shows an estimate, based on measurements
  made with a ruler.
- It stops if the window is no longer in front, if the app goes quiet for more than half a second, if the
  gamepad is unplugged, and when you quit.
- The original link is not protected: another app nearby can call the car.
- The app opens no network port and its code sends no data. Settings stay on the computer.

## Authors

[leodubleu](https://github.com/leodubleu) and Claude (Anthropic).

The Bluetooth message format comes from [BrickController2](https://github.com/vicocz/brickcontroller2) (MIT
licence, [copy](rs01-rust/LICENCE-brickcontroller2.txt)). The 3D uses three.js (MIT) and the Saira font (OFL).

Pilobrik is under the [MIT licence](LICENSE). The `CREDITS.txt` file that comes with the apps lists the licences
of everything they contain.

A personal project, not affiliated with CaDA or Renault.
