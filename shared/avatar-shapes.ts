// The ten avatar shapes, as stored in users.avatar_shape.
// The colour comes from the role, so only the shape is saved.
export const avatarShapes = [
  'scallop',
  'burst',
  'heart',
  'clover',
  'bolt',
  'bow',
  'leaf',
  'halves',
  'moon',
  'petals',
] as const

export type AvatarShape = (typeof avatarShapes)[number]
