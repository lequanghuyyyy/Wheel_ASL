import React, { useEffect, useRef } from 'react';
import Icon from './Icon';

// Dùng <dialog> của trình duyệt: có sẵn phím Esc và giữ tiêu điểm bên trong
export default function Dialog({ title, className = '', onClose, children, style }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      style={style}
      aria-label={title}
      onCancel={(e) => {
        // Hộp chọn file bị hủy cũng phát sự kiện cancel và nổi bọt lên đây
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => e.target === ref.current && onClose()}
    >
      <div className="dialog-body">
        <button className="icon-btn dialog-close" onClick={onClose} aria-label="Đóng">
          <Icon name="close" />
        </button>
        {children}
      </div>
    </dialog>
  );
}
