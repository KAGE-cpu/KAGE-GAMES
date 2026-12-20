export function addFixedBox(world, R, { center, halfExtents, friction = 0.82, restitution = 0, rotation }) {
  const collider = R.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z)
    .setTranslation(center.x, center.y, center.z)
    .setFriction(friction)
    .setRestitution(restitution);
  if (rotation) collider.setRotation(rotation);
  return world.createCollider(collider);
}

export function addKinematicBox(world, R, { center, halfExtents, friction = 0.7, rotation }) {
  const bodyDescription = R.RigidBodyDesc.kinematicPositionBased()
    .setTranslation(center.x, center.y, center.z);
  if (rotation) bodyDescription.setRotation(rotation);
  const body = world.createRigidBody(bodyDescription);
  const collider = R.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z)
    .setFriction(friction);
  world.createCollider(collider, body);
  return { body, collider, halfExtents };
}
