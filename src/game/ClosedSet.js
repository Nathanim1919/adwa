/**
 * A place that exists only for a cutscene, closed on all sides. While it is open the world outside is not drawn.
 * `set` has a `group` with everything in it, and an `update(dt)`.
 */
export class ClosedSet {
  constructor(game, set) {
    this.g = game;
    this.set = set;
  }

  /**
   * Sends the set to the graphics card while the game loads.
   * It joins the scene only when it opens: even invisible people cost time in every frame.
   */
  prepare(position) {
    const { g, set } = this;
    set.group.position.copy(position);
    set.group.updateMatrixWorld(true);
    const { gl } = g.renderer;
    set.group.traverse((node) => {
      if (!node.isMesh) return;
      for (const value of Object.values(node.material)) if (value?.isTexture && value.image) gl.initTexture(value);
    });
    gl.compile(set.group, g.camera, g.scene);
  }

  open() {
    const { g, set } = this;
    this.hidden = g.scene.children.filter((child) => child.visible && !child.isLight);
    for (const child of this.hidden) child.visible = false;
    g.scene.add(set.group);
    g.stageFloor = set.group.position.y; // shadows are cast around this height
    g.systems.push(set);
  }

  /** Brings the world back. The set is gone for good, unless it is needed `again`. */
  close({ again = false } = {}) {
    const { g, set } = this;
    for (const child of this.hidden) child.visible = true;
    g.stageFloor = null;
    g.systems.splice(g.systems.indexOf(set), 1);
    g.scene.remove(set.group);
    if (!again) this.free();
  }

  /** Gives back the graphics memory of everything made for this set alone. Bodies are shared with the village, so they stay. */
  free() {
    this.set.dispose?.();
    this.set.group.traverse((node) => {
      if (!node.isMesh || node.isSkinnedMesh) return;
      node.geometry.dispose();
      for (const value of Object.values(node.material)) if (value?.isCanvasTexture) value.dispose();
    });
  }
}
