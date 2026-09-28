export function pickWallPhotos(memories, random = Math.random) {
  const albums = memories.filter(memory => memory.media.length > 0);
  for (let i = albums.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [albums[i], albums[j]] = [albums[j], albums[i]];
  }
  // ponytail: eight albums keep the single-screen canvas readable; the full gallery shows the rest.
  return albums.slice(0, 8).map(memory => ({ memory, index: Math.floor(random() * memory.media.length) }));
}
