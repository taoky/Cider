// Load the ESM client only when YouTube lyrics are requested. Electron 45's
// Node runtime supports require(esm); no player JavaScript is needed for search.
async function createClient() {
  const { Innertube } = require("youtubei.js");
  return Innertube.create({
    lang: "en",
    retrieve_player: false,
    fetch: (input, init = {}) => {
      const timeout = AbortSignal.timeout(15000);
      const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
      return fetch(input, { ...init, signal });
    },
  });
}

function createYouTubeSearch(makeClient = createClient) {
  let client;
  return async (track, artist) => {
    if (typeof track !== "string" || typeof artist !== "string" || !track.trim() || track.length > 1000 || artist.length > 1000) return [];
    // Share concurrent initialization, but allow a later request to retry an
    // initialization that failed while the machine was offline.
    if (!client)
      client = Promise.resolve()
        .then(makeClient)
        .catch((error) => {
          client = undefined;
          throw error;
        });
    const youtube = await client;
    const result = await youtube.search(`${track.trim()} ${artist.trim()} official video`, { type: "video" });
    return result.videos
      .map((video) => video.video_id ?? video.content_id ?? video.id)
      .filter((id) => typeof id === "string" && /^[A-Za-z0-9_-]{11}$/.test(id))
      .map((id) => ({ id: { videoId: id } }));
  };
}

module.exports = { createYouTubeSearch, searchYouTube: createYouTubeSearch() };
