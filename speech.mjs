// Phonon emits PCM WAVs. Keep a single ordered synthesis queue per output.
export function sentenceQueue(synthesize, emit, clean) {
  let buffer='', full='', work=Promise.resolve(), failure, size=44;
  const parts=[];
  let spoken='';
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
        throw new Error('Phonon returned incompatible WAV audio.');
      }
      size+=wav.length-44;
      if (size>64*1024*1024) throw new Error('Speech exceeds 64 MB.');
      parts.push(parts.length ? wav.subarray(44) : wav);
      emit(wav.toString('base64'));
    }).catch(error=>{failure=error;});
  }
  return {
    add(delta) {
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
      const final=text.trim();
      // Agent tool turns can have separate preliminary and final messages.
      if (clean) enqueue(final.startsWith(spoken) ? final.slice(spoken.length) : final);
      else if (!full.trimEnd().endsWith(final)) enqueue(final);
      else enqueue(buffer);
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
