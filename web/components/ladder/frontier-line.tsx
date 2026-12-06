import { motion } from "framer-motion";

export function FrontierLine({ bits }: { bits: number }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scaleX: 0.6 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
      className="relative flex items-center gap-3 bg-broken-soft/60 px-4 py-1.5 sm:px-5"
    >
      <span className="h-px flex-1 border-t border-dashed border-broken" />
      <span className="text-center font-mono text-[11.5px] font-medium text-broken sm:whitespace-nowrap">
        Frontier · {bits} bits · the largest rung broken so far
      </span>
      <span className="h-px w-8 border-t border-dashed border-broken" />
    </motion.div>
  );
}
