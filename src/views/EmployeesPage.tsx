import React from 'react';
import { EmployeesProvider, useEmployees } from '../context/EmployeesContext';
import { EmployeeModalProvider, useEmployeeModal } from '../context/EmployeeModalContext';
import { Plus, Phone, Mail, Pencil, Trash2 } from 'lucide-react';
import { Employee } from '../types';
import EmployeeFormModal from '../components/EmployeeFormModal';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import { useCanEdit } from '../lib/session';
import { SearchInput, matchSearchQuery } from '../components/SearchInput';
import { Pagination, usePagination } from '../components/Pagination';
import { SortableHeader, formatCreatedAt, sortList, useListSort } from '../components/SortableHeader';

export default function EmployeesPage() {
  return (
    <EmployeesProvider>
      <EmployeeModalProvider>
        <EmployeesPageContent />
      </EmployeeModalProvider>
    </EmployeesProvider>
  );
}

function EmployeesPageContent() {
  const canEdit = useCanEdit();
  const {
    employeeSearchQuery,
    setEmployeeSearchQuery,
    employees,
    handleDeleteEmployee,
    handleSaveEmployee,
  } = useEmployees();

  const {
    isEmployeeFormOpen,
    setIsEmployeeFormOpen,
    setIsEmployeeFormOpen: setEmployeeFormOpen,
    editingEmployee,
    setEditingEmployee,
  } = useEmployeeModal();

  const [deleteTargetEmployee, setDeleteTargetEmployee] = React.useState<Employee | null>(null);

  // Oldest first, as the server sends them.
  const { sort, toggle: toggleSort, newRecordPage } = useListSort({ by: 'createdAt', order: 'asc' });
  const list = sortList(
    employees.filter((e) => matchSearchQuery([e.name, e.email, e.phone], employeeSearchQuery)),
    sort,
  );
  const pagination = usePagination(list);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Base de Empregados */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden flex flex-col p-6">
        
        {/* Outer Search block and filter by name */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-slate-100 pb-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 tracking-tight font-sans">Base de Empregados</h3>
          </div>
          
          {/* Search query and action buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
            <SearchInput
              placeholder="Filtrar empregados por nome, fone, e-mail..."
              value={employeeSearchQuery}
              onChange={(query) => {
                setEmployeeSearchQuery(query);
                pagination.setPage(1);
              }}
              className="w-full sm:w-72"
            />

            {canEdit && (
              <button
                onClick={() => {
                  setEditingEmployee(null);
                  setIsEmployeeFormOpen(true);
                }}
                className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm font-sans shrink-0"
              >
                <Plus size={14} />
                Novo Empregado
              </button>
            )}
          </div>
        </div>

        {/* Employees Table */}
        <div className="overflow-x-auto animate-in duration-300">
          <table id="employees-table" className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-slate-450 uppercase tracking-wider text-[10px] font-bold">
                <SortableHeader by="name" sort={sort} onToggle={toggleSort}>
                  Nome
                </SortableHeader>
                <th className="py-3.5 px-4 font-semibold font-sans">Contato (Fone & E-mail)</th>
                <SortableHeader by="createdAt" sort={sort} onToggle={toggleSort} className="whitespace-nowrap">
                  Cadastro
                </SortableHeader>
                {canEdit && (
                  <th className="py-3.5 px-4 font-semibold text-center w-28 font-sans">Ações</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm font-sans">
              {(() => {
                if (list.length === 0) {
                  return (
                    <tr>
                      <td colSpan={canEdit ? 4 : 3} className="py-12 text-center text-slate-500 text-xs font-medium">
                        <div className="flex flex-col items-center gap-1.5 py-4">
                          <span className="text-xl">🔍</span>
                          <p className="font-semibold text-slate-700">Nenhum empregado encontrado com o filtro "{employeeSearchQuery}"</p>
                          <p className="text-[10px] text-slate-400">Tente buscar por outro termo{canEdit && " ou cadastre um novo empregado"}.</p>
                        </div>
                      </td>
                    </tr>
                  );
                }

                return pagination.pageItems.map((employee) => (
                  <tr key={employee.id} className="hover:bg-slate-50/50 transition">
                    <td className="py-4 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-xs text-slate-700 uppercase shrink-0">
                          {employee.name.substring(0, 2)}
                        </div>
                        <span className="truncate max-w-[200px]" title={employee.name}>
                          {employee.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-xs font-semibold text-slate-650">
                      <div className="space-y-1">
                        {employee.phone && (
                          <div className="flex items-center gap-1.5 text-slate-700">
                            <Phone size={12} className="text-slate-400 shrink-0" />
                            <span>{employee.phone}</span>
                          </div>
                        )}
                        {employee.email ? (
                          <div className="flex items-center gap-1.5 text-slate-600">
                            <Mail size={12} className="text-slate-400 shrink-0" />
                            <a href={`mailto:${employee.email}`} className="hover:underline hover:text-slate-850 font-medium truncate max-w-[250px]" title={employee.email}>
                              {employee.email}
                            </a>
                          </div>
                        ) : (
                          !employee.phone && <span className="text-slate-400 italic font-normal">Sem contatos</span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-xs font-medium text-slate-600 whitespace-nowrap" title={employee.createdAt ? new Date(employee.createdAt).toLocaleString('pt-BR') : 'Ainda não salvo'}>
                      {formatCreatedAt(employee.createdAt)}
                    </td>
                    {canEdit && (
                      <td className="py-4 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setEditingEmployee(employee);
                              setIsEmployeeFormOpen(true);
                            }}
                            className="p-2 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                            title="Editar Cadastro"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => setDeleteTargetEmployee(employee)}
                            className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Excluir Cadastro"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onPageChange={pagination.setPage}
          itemLabel="empregados"
        />

      </div>

      <EmployeeFormModal
        isOpen={isEmployeeFormOpen}
        onClose={() => {
          setEmployeeFormOpen(false);
          setEditingEmployee(null);
        }}
        onSave={(data) => {
          handleSaveEmployee(data);
          // A new record: show its page when the sort says where it is (by date it is the newest).
          if (!data.id) {
            const page = newRecordPage();
            if (page !== undefined) pagination.setPage(page);
          }
        }}
        employee={editingEmployee}
      />

      <ConfirmDeleteModal
        isOpen={!!deleteTargetEmployee}
        onClose={() => setDeleteTargetEmployee(null)}
        onConfirm={() => {
          if (deleteTargetEmployee) {
            handleDeleteEmployee(deleteTargetEmployee.id);
          }
        }}
        title="Excluir Cadastro de Empregado"
        message={`Tem certeza que deseja excluir o empregado "${deleteTargetEmployee?.name}"? Só é possível excluir empregados que não estejam escalados.`}
        confirmText="Sim, Excluir"
        cancelText="Cancelar"
      />
    </div>
  );
}
