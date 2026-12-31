// Speech adapters emit PCM WAVs. Keep a single ordered synthesis queue per output.
export function sentenceQueue(synthesize, emit, clean) {
  let buffer='', full='', work=Promise.resolve(), failure, size=44;
  const parts=[];
  let spoken='', messageId;
  // Parse the accumulated source at sentence boundaries so markdown syntax
  // split across deltas remains intact. Finish receives the node's plain text.
  function streamClean(delta) {
    if (full.length>16384 || !/[.?!…]\s|\n/u.test(full.slice(-delta.length-1))) return;
    const text=clean(full);
    if (!text.startsWith(spoken)) return;
    const rest=text.slice(spoken.length);
    const boundary=/[.!?…]+["'”’)]*(?=\s|$)|\n+/gu;
    let match, start=0;
    while ((match=boundary.exec(rest))) {
      const end=boundary.lastIndex;
      const sentence=rest.slice(start,end);
      // Wait for closing markup before speaking a partial label or emphasis.
      if (/[\[<`*]|__/.test(sentence)) break;
      enqueue(sentence);
      start=end;
    }
    spoken+=rest.slice(0,start);
  }
  function enqueue(text) {
    if (!text.trim()) return;
    work=work.then(async()=>{
      if (failure) return;
      const wav=await synthesize(text.trim());
      if (wav.toString('ascii',36,40)!=='data' || (parts.length && !wav.subarray(12,36).equals(parts[0].subarray(12,36)))) {
        throw new Error('Speech model returned incompatible WAV audio.');
      }
      size+=wav.length-44;
      if (size>64*1024*1024) throw new Error('Speech exceeds 64 MB.');
      parts.push(parts.length ? wav.subarray(44) : wav);
      emit(wav.toString('base64'));
    }).catch(error=>{failure=error;});
  }
  return {
    add(delta, id) {
      // Codex can send separate progress and answer items in a single turn.
      // Keep the queued WAVs, but never parse one item's Markdown into another.
      if (id!=null && id!==messageId) {
        full=buffer=spoken='';
        messageId=id;
      }
      full+=delta;
      if (clean) return streamClean(delta);
      buffer+=delta;
      let boundary;
      while ((boundary=buffer.match(/[.!?…]+["'”’)]*(?=\s)|\n+/u))) {
        const end=boundary.index+boundary[0].length;
        const text=buffer.slice(0,end);
        enqueue(text);
        buffer=buffer.slice(end);
      }
    },
    async finish(text) {
      if (!full) return null;
      // Match the final reply against the streamed transcript, not the WAVs
      // already emitted. Providers without item IDs can prepend tool updates.
      const normalize=value=>value.trim().replace(/\s+/gu,' ');
      const final=normalize(text);
      const streamed=normalize(clean ? clean(full) : full);
      const queued=normalize(clean ? spoken : full.slice(0,full.length-buffer.length));
      const offset=streamed.endsWith(final) ? streamed.length-final.length : 0;
      const prefix=queued.slice(offset);
      enqueue(final.startsWith(prefix) ? final.slice(prefix.length) : final);
      await work;
      if (failure) throw failure;
      if (!parts.length) return null;
      const result=Buffer.concat(parts);
      result.writeUInt32LE(result.length-8,4);
      result.writeUInt32LE(result.length-44,40);
      return result;
    },
    idle:()=>work
  };
}
