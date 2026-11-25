'use client'

import AssignedLeads from './assigned-leads'
import CsvImport from './csv-import'
import MyListings from './my-listings'

export default function BrokerPanel() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-5 py-6">
      <h1 className="font-wide text-2xl font-bold text-forest">Mi panel</h1>
      <MyListings />
      <AssignedLeads />
      <CsvImport />
    </div>
  )
}
