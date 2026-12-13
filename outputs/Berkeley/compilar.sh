#!/bin/sh
set -eu
cd "$(dirname "$0")"
arduino-cli compile --fqbn esp32:esp32:esp32cam \
    --build-property 'compiler.c.elf.extra_flags=-Wl,--wrap=ll_cam_set_sample_mode,--wrap=esp32_camera_gc2145_init' \
    DiffuserUSB
