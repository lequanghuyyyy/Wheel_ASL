import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createCageScene } from '../lib/cageScene';
import { prefersReducedMotion } from '../lib/members';

const CageGame = forwardRef(function CageGame({ members, onDone, onTap }, ref) {
  const hostRef = useRef(null);
  const sceneRef = useRef(null);
  const handlers = useRef({});
  handlers.current = { onDone, onTap };
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let scene;
    try {
      scene = createCageScene(hostRef.current, {
        onDrawn: (...args) => handlers.current.onDone(...args),
        onTap: () => handlers.current.onTap(),
      });
    } catch {
      setFailed(true);
      return undefined;
    }
    sceneRef.current = scene;
    return () => {
      sceneRef.current = null;
      scene.dispose();
    };
  }, []);

  useEffect(() => sceneRef.current?.setMembers(members), [members]);

  useImperativeHandle(ref, () => ({
    spin(winner) {
      if (!sceneRef.current) return false;
      sceneRef.current.spin(winner, prefersReducedMotion());
      return true;
    },
  }));

  return (
    <div className="cage" ref={hostRef} role="img" aria-label={`Lồng cầu có ${members.length} quả bóng`}>
      {failed && (
        <p className="cage-failed">
          Máy này không chạy được hình 3D, dùng tạm Vòng quay nhé
        </p>
      )}
    </div>
  );
});

export default CageGame;
