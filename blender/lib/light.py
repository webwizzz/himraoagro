"""Evaluates src/stage/light-rig.json as an environment image for Cycles."""

import json
from pathlib import Path

import numpy as np

RIG = json.loads(
    (Path(__file__).parents[2] / "src/stage/light-rig.json").read_text()
)


def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def radiance(d, mood="fog"):
    """Light arriving from unit directions d (..., 3), Y up."""
    rig = RIG[mood]
    y = d[..., 1:2]
    zenith, horizon, ground = (np.array(rig[k]) for k in ("zenith", "horizon", "ground"))
    out = horizon + (zenith - horizon) * _smooth(0.02, 0.62, y)
    out = ground + (out - ground) * _smooth(-0.22, 0.05, y)
    for box in rig["boxes"]:
        c = np.array(box["dir"], float)
        c /= np.linalg.norm(c)
        right = np.cross([0, 1, 0], c)
        right /= np.linalg.norm(right)
        up = np.cross(c, right)
        along = d @ c
        safe = np.maximum(along, 1e-4)
        u, v = np.abs(d @ right) / safe, np.abs(d @ up) / safe
        s, (w, h) = box["soft"], box["half"]
        inside = (1 - _smooth(w - s, w + s, u)) * (1 - _smooth(h - s, h + s, v)) * (along > 0)
        out = out + inside[..., None] * np.array(box["color"])
    return out


def equirect(mood="fog", height=512):
    """Equirectangular image, row 0 at the top, laid out for Blender's world."""
    v = (np.arange(height) + 0.5) / height * np.pi
    u = (np.arange(height * 2) + 0.5) / (height * 2) * 2 * np.pi
    theta, phi = np.meshgrid(v, u, indexing="ij")
    # Cycles puts +X at the image centre and turns clockwise from there
    turn = np.pi - phi
    x, y = np.cos(turn) * np.sin(theta), np.sin(turn) * np.sin(theta)
    d = np.stack([x, np.cos(theta), -y], -1)
    return radiance(d, mood)


def harmonics(mood="fog", height=256):
    """Nine RGB coefficients in the order three.js uses."""
    v = (np.arange(height) + 0.5) / height * np.pi
    u = (np.arange(height * 2) + 0.5) / (height * 2) * 2 * np.pi
    theta, phi = np.meshgrid(v, u, indexing="ij")
    x, y, z = np.sin(theta) * np.cos(phi), np.cos(theta), np.sin(theta) * np.sin(phi)
    light = radiance(np.stack([x, y, z], -1), mood)
    area = np.sin(theta) * (np.pi / height) ** 2
    basis = [
        0.282095 * np.ones_like(x), 0.488603 * y, 0.488603 * z, 0.488603 * x,
        1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1),
        1.092548 * x * z, 0.546274 * (x * x - y * y),
    ]
    return np.array([(light * (b * area)[..., None]).sum((0, 1)) for b in basis])
