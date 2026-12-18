import React, { useEffect } from "react";
import { motion, AnimatePresence, useMotionValue, useTransform } from "motion/react";
import { useAppStore } from "../lib/store";
import { Toast } from "../types";
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from "lucide-react";

interface ToastItemProps {
  toast: Toast;
  onClose: () => void;
}

const ToastItem: React.FC<ToastItemProps> = ({ toast, onClose }) => {
  const x = useMotionValue(0);
  
  // High fidelity drag interaction physics
  const opacity = useTransform(x, [-120, 0, 120], [0, 1, 0]);
  const scale = useTransform(x, [-120, 0, 120], [0.93, 1, 0.93]);
  const rotate = useTransform(x, [-120, 0, 120], [-6, 0, 6]);

  useEffect(() => {
    if (toast.duration !== 0) {
      const timer = setTimeout(() => {
        onClose();
      }, toast.duration || 4000);
      return () => clearTimeout(timer);
    }
  }, [toast, onClose]);

  // Premium liquid-glass theme settings based on type
  let Icon = CheckCircle2;
  let badgeGradient = "from-emerald-400 to-teal-500";
  let glowColor = "rgba(16, 185, 129, 0.25)"; // Green glow
  let glowBg = "#10b981";
  let borderStyle = "border-emerald-500/15";

  switch (toast.type) {
    case "error":
      Icon = AlertCircle;
      badgeGradient = "from-rose-400 to-red-500";
      glowColor = "rgba(244, 63, 94, 0.25)";
      glowBg = "#f43f5e";
      borderStyle = "border-rose-500/15";
      break;
    case "warning":
      Icon = AlertTriangle;
      badgeGradient = "from-amber-400 to-orange-500";
      glowColor = "rgba(245, 158, 11, 0.25)";
      glowBg = "#f59e0b";
      borderStyle = "border-amber-500/15";
      break;
    case "info":
      Icon = Info;
      badgeGradient = "from-slate-700 to-slate-900";
      glowColor = "rgba(99, 102, 241, 0.25)";
      glowBg = "#6366f1";
      borderStyle = "border-slate-600/15";
      break;
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -25, scale: 0.92, filter: "blur(4px)" }}
      animate={{ 
        opacity: 1, 
        y: 0, 
        scale: 1, 
        filter: "blur(0px)",
        transition: {
          type: "spring",
          stiffness: 380,
          damping: 26,
          mass: 0.6
        }
      }}
      exit={{ 
        opacity: 0, 
        scale: 0.94, 
        y: -12, 
        filter: "blur(2px)",
        transition: { 
          duration: 0.18, 
          ease: "easeOut" 
        } 
      }}
      style={{ 
        x, 
        opacity, 
        scale, 
        rotate,
        boxShadow: `0 8px 32px -6px rgba(15,23,42,0.35), 0 0 16px ${glowColor}, inset 0 1px 0 0 rgba(255,255,255,0.1)`
      }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.6}
      onDragEnd={(_e, info) => {
        if (Math.abs(info.offset.x) > 80) {
          onClose();
        }
      }}
      className={`relative pointer-events-auto w-[340px] max-w-full overflow-hidden rounded-xl border ${borderStyle} bg-slate-950/85 backdrop-blur-md p-3 cursor-grab active:cursor-grabbing`}
    >
      {/* Soft color ambient blur */}
      <div 
        className="absolute -left-6 -top-6 w-16 h-16 rounded-full filter blur-xl opacity-20 pointer-events-none"
        style={{ backgroundColor: glowBg }}
      />
      
      {/* Glare reflect layer */}
      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.02] to-white/[0.05] pointer-events-none" />

      <div className="flex items-center gap-3 relative z-10">
        {/* Animated fluid badge */}
        <div className={`relative shrink-0 flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br ${badgeGradient} shadow-sm border border-white/10`}>
          <Icon className="w-4 h-4 text-white" />
        </div>

        {/* Clear compact message layout */}
        <div className="flex-1 min-w-0 py-0.5">
          <p className="text-xs sm:text-sm font-medium text-slate-100 leading-snug tracking-tight">
            {toast.message}
          </p>
        </div>

        {/* Elegant close button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="shrink-0 p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </motion.div>
  );
};

export const ToastContainer: React.FC = () => {
  const toasts = useAppStore((state) => state.toasts);
  const removeToast = useAppStore((state) => state.removeToast);

  return (
    <div className="fixed top-6 left-0 right-0 z-[9999] flex flex-col gap-2.5 pointer-events-none w-full px-4 sm:px-0 sm:w-[340px] mx-auto select-none items-center">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};
