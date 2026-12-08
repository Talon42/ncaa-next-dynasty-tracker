// Tremor Table [v1.0.0] — source adapted from the official Tremor UI Table documentation.
import React from "react"
import { cx } from "../lib/utils"

const TableRoot = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, children, ...props }, ref) => (
  <div ref={ref} className={cx("w-full overflow-auto whitespace-nowrap", className)} {...props}>{children}</div>
))
TableRoot.displayName = "TableRoot"

const Table = React.forwardRef<HTMLTableElement, React.TableHTMLAttributes<HTMLTableElement>>(({ className, ...props }, ref) => (
  <table ref={ref} tremor-id="tremor-raw" className={cx("w-full caption-bottom border-b border-gray-200 dark:border-gray-800", className)} {...props}/>
))
Table.displayName = "Table"

const TableHead = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(({ className, ...props }, ref) => <thead ref={ref} className={cx(className)} {...props}/> )
TableHead.displayName = "TableHead"
const TableHeaderCell = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(({ className, ...props }, ref) => <th ref={ref} className={cx("border-b border-gray-200 px-4 py-3.5 text-left text-sm font-semibold text-gray-900 dark:border-gray-800 dark:text-gray-50", className)} {...props}/> )
TableHeaderCell.displayName = "TableHeaderCell"
const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(({ className, ...props }, ref) => <tbody ref={ref} className={cx("divide-y divide-gray-200 dark:divide-gray-800", className)} {...props}/> )
TableBody.displayName = "TableBody"
const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(({ className, ...props }, ref) => <tr ref={ref} className={cx("[&_td:last-child]:pr-4 [&_th:last-child]:pr-4 [&_td:first-child]:pl-4 [&_th:first-child]:pl-4", className)} {...props}/> )
TableRow.displayName = "TableRow"
const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(({ className, ...props }, ref) => <td ref={ref} className={cx("p-4 text-sm text-gray-600 dark:text-gray-400", className)} {...props}/> )
TableCell.displayName = "TableCell"
export { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRoot, TableRow }
