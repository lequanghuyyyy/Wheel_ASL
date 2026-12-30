import React, { useEffect, useState } from 'react';
import { TONES, initial } from '../lib/members';

export default function Avatar({ name, photo, index = 0, tone }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [photo]);
  return (
    <span className="avatar" style={{ background: tone ?? TONES[index % TONES.length] }}>
      {photo && !broken ? (
        <img src={photo} alt="" onError={() => setBroken(true)} />
      ) : (
        initial(name)
      )}
    </span>
  );
}
