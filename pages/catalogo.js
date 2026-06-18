import { useState, useEffect, useCallback } from 'react'
import Layout from '@/components/Layout'
import ProtectedRoute from '@/components/ProtectedRoute'
import InsumoTable from '@/components/catalogo/InsumoTable'
import InsumoModal from '@/components/catalogo/InsumoModal'
import SemanticSearch from '@/components/catalogo/SemanticSearch'
import { getToken } from '@/lib/auth'
import { apiFetch } from '@/lib/api'

const TABS = [
  { key: 'material',   label: 'Materiales',    endpoint: '/insumos/materiales', testid: 'tab-materiales' },
  { key: 'mano_obra',  label: 'Mano de Obra',  endpoint: '/insumos/mano_obra',  testid: 'tab-mano-obra' },
  { key: 'maquinaria', label: 'Maquinaria',    endpoint: '/insumos/maquinaria', testid: 'tab-maquinaria' },
]

export default function CatalogoPage() {
  const [activeTab,       setActiveTab]       = useState('material')
  const [items,           setItems]           = useState([])
  const [loading,         setLoading]         = useState(false)
  const [modalOpen,       setModalOpen]       = useState(false)
  const [editingInsumo,   setEditingInsumo]   = useState(null)
  const [searchResults,   setSearchResults]   = useState(null)
  const [page,            setPage]            = useState(1)
  const [total,           setTotal]           = useState(0)
  const [notification,    setNotification]    = useState(null)

  const PER_PAGE = 50
  const tab      = TABS.find(t => t.key === activeTab)

  const fetchItems = useCallback(async (currentPage = 1) => {
    setLoading(true)
    try {
      const data = await apiFetch(
        `${tab.endpoint}?page=${currentPage}&per_page=${PER_PAGE}`,
        { token: getToken() }
      )
      setItems(data.items)
      setTotal(data.total)
      setPage(currentPage)
      setSearchResults(null)
    } catch (err) {
      showNotification('Error al cargar el catálogo: ' + err.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    fetchItems(1)
  }, [activeTab])

  function showNotification(msg, type = 'success') {
    setNotification({ msg, type })
    setTimeout(() => setNotification(null), 3500)
  }

  function handleOpenCreate() {
    setEditingInsumo(null)
    setModalOpen(true)
  }

  function handleOpenEdit(insumo) {
    setEditingInsumo(insumo)
    setModalOpen(true)
  }

  async function handleSave(form) {
    const token  = getToken()
    const isEdit = !!editingInsumo?.id
    const url    = isEdit ? `${tab.endpoint}?id=${editingInsumo.id}` : tab.endpoint

    await apiFetch(url, {
      method: isEdit ? 'PUT' : 'POST',
      data:   form,
      token,
    })

    showNotification(isEdit ? 'Actualizado correctamente' : 'Creado correctamente')
    fetchItems(page)
  }

  async function handleDelete(id) {
    try {
      await apiFetch(`${tab.endpoint}?id=${id}`, { method: 'DELETE', token: getToken() })
      showNotification('Eliminado correctamente')
      fetchItems(page)
    } catch (err) {
      showNotification('Error al eliminar: ' + err.message, 'error')
    }
  }

  const displayItems = searchResults !== null ? searchResults : items

  return (
    <ProtectedRoute>
      <Layout>
        {/* Notificación toast */}
        {notification && (
          <div
            className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium text-white transition-all ${
              notification.type === 'error' ? 'bg-red-500' : 'bg-green-500'
            }`}
          >
            {notification.msg}
          </div>
        )}

        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Catálogo de Insumos</h1>
            <p className="text-gray-500 text-sm mt-0.5">
              Materiales, Mano de Obra y Maquinaria de tu empresa
            </p>
          </div>
          <button
            onClick={handleOpenCreate}
            data-testid="btn-agregar-material"
            className="bg-primario text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primario-dark transition-colors"
          >
            + Agregar
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-4 bg-gray-100 p-1 rounded-lg w-fit">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              data-testid={t.testid}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === t.key
                  ? 'bg-white text-gray-800 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Búsqueda */}
        <div className="mb-4">
          <SemanticSearch
            tipo={activeTab}
            onResults={results => setSearchResults(results)}
          />
        </div>

        {/* Contador */}
        <div className="text-xs text-gray-400 mb-2">
          {searchResults !== null
            ? `${searchResults.length} resultado(s) de búsqueda`
            : `${total} registro(s) total · Página ${page}`
          }
        </div>

        {/* Tabla */}
        <InsumoTable
          tipo={activeTab}
          items={displayItems}
          loading={loading}
          onEdit={handleOpenEdit}
          onDelete={handleDelete}
        />

        {/* Paginación */}
        {!searchResults && total > PER_PAGE && (
          <div className="flex justify-center gap-2 mt-4">
            <button
              disabled={page <= 1}
              onClick={() => fetchItems(page - 1)}
              className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40 hover:bg-gray-50"
            >
              ← Anterior
            </button>
            <span className="px-3 py-1.5 text-sm text-gray-500">
              {page} / {Math.ceil(total / PER_PAGE)}
            </span>
            <button
              disabled={page >= Math.ceil(total / PER_PAGE)}
              onClick={() => fetchItems(page + 1)}
              className="px-3 py-1.5 text-sm border rounded-lg disabled:opacity-40 hover:bg-gray-50"
            >
              Siguiente →
            </button>
          </div>
        )}

        {/* Modal */}
        {modalOpen && (
          <InsumoModal
            tipo={activeTab}
            insumo={editingInsumo}
            onSave={handleSave}
            onClose={() => setModalOpen(false)}
          />
        )}
      </Layout>
    </ProtectedRoute>
  )
}
