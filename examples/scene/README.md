# scene

A camera, a slightly rotated cube, and the matrices that connect them. The
program computes where each corner of the cube lands on a 640 by 360
screen, and draws the cube's edges as text, the way a GPU would draw them
as pixels.

```sh
wip run examples/scene/main.wip
wip test examples/scene/main.wip
```

What it demonstrates:

- **`std::math`:** `Vec3`, `Quat`, `Mat4` and related types, with
  operators, as in `projection * view * model` and `clip.xyz() / clip.w`.
- **The conventions GPUs use:** a matrix multiplies a vector on its right,
  so `a * b` applies `b` first; the camera looks down the `-z` axis with
  `y` pointing up; and `perspective` produces OpenGL's depth range, from
  `-1` to `1`.
- **Converting clip coordinates to pixels:** divide by `w`, then map the
  range from `-1` to `1` onto the screen, where `y` counts down from the
  top.
- **Testing a picture:** the tests check that the centre of the scene is
  in the middle of the screen, that nearer things are larger, and that up
  is drawn as up.
