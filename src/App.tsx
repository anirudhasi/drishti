import { AnimatePresence, motion } from 'framer-motion'
import { CoverageStrip, Sidebar, Topbar } from './components/Shell'
import { Inbox } from 'lucide-react'
import { Button } from './components/ui'
import { data, StoreProvider, useStore } from './store'
import Audit from './views/Audit'
import Files from './views/Files'
import Evaluation from './views/Evaluation'
import Board from './views/Board'
import Cockpit from './views/Cockpit'
import Command from './views/Command'
import Mapper from './views/Mapper'
import Reports from './views/Reports'

function Main() {
  const { view, active, rev, go } = useStore()
  const needs = view === 'mapper' ? data.parameters.length > 0 : view === 'command' || view === 'audit' || view === 'files' ? true : data.findings.length > 0 && data.parameters.length > 0
  const V = needs ? { command: Command, mapper: Mapper, board: Board, cockpit: Cockpit, reports: Reports, evaluation: Evaluation, files: Files, audit: Audit }[view] : () => (
    <div className="grid place-items-center p-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand"><Inbox size={26} /></span>
      <h2 className="mt-4 text-[18px] font-semibold">Nothing here yet for {data.tender.number}</h2>
      <p className="mt-1 max-w-md text-[13.5px] text-ink-muted">{view === 'mapper' ? 'Upload the NIT and let Drishti read its rules first.' : 'Read the NIT rules and add bidder documents to see scrutiny results here.'}</p>
      <Button className="mt-5" onClick={() => go('command')}>Go to tender setup</Button>
    </div>)
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="relative min-w-0 flex-1">
        <Topbar />
        {view !== 'cockpit' && view !== 'mapper' && <CoverageStrip />}
        <AnimatePresence mode="wait">
          <motion.main key={`${view}-${active}-${rev}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .22 }}>
            <V />
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  )
}
export default function App() { return <StoreProvider><Main /></StoreProvider> }
