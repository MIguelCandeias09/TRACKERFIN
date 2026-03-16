import React from 'react'
import { FiEdit2, FiSave } from 'react-icons/fi'

function Profile() {
  return (
    <div className="p-8">
      <h1 className="text-4xl font-bold text-primary-900 mb-8">Perfil</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="md:col-span-1">
          <div className="bg-white rounded-lg shadow-md p-6 border border-neutral-200 text-center">
            <div className="w-24 h-24 bg-gradient-to-br from-accent-400 to-accent-600 rounded-full flex items-center justify-center text-white font-bold text-3xl mx-auto mb-4">
              JS
            </div>
            <h2 className="text-2xl font-bold text-primary-900">João Silva</h2>
            <p className="text-neutral-600 mt-1">joao@example.com</p>
            <p className="text-sm text-neutral-500 mt-4">Membro desde Março 2024</p>
          </div>
        </div>

        {/* Profile Details */}
        <div className="md:col-span-2">
          <div className="bg-white rounded-lg shadow-md p-6 border border-neutral-200">
            <h3 className="text-xl font-bold text-primary-900 mb-6 flex items-center gap-2">
              <FiEdit2 size={24} />
              Informações Pessoais
            </h3>

            <form className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-2">
                    Nome Completo
                  </label>
                  <input
                    type="text"
                    defaultValue="João Silva"
                    className="w-full px-4 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    defaultValue="joao@example.com"
                    className="w-full px-4 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-2">
                    Telefone
                  </label>
                  <input
                    type="tel"
                    defaultValue="+351 912 345 678"
                    className="w-full px-4 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-neutral-700 mb-2">
                    Contacto de Emergência
                  </label>
                  <input
                    type="tel"
                    defaultValue="+351 987 654 321"
                    className="w-full px-4 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-3 bg-accent-500 text-white rounded-lg font-semibold hover:bg-accent-600 transition-colors"
              >
                <FiSave size={20} />
                Guardar Alterações
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Profile
