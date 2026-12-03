import { useState } from 'react'
import { CarIcon } from '../Icons'

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  address: '',
  plate: '',
  model: '',
  year: '',
}

const CURRENT_YEAR = new Date().getFullYear()

function validateCustomer(form) {
  const nextErrors = {}
  if (!form.name.trim()) nextErrors.name = 'Nama wajib diisi.'
  if (!form.phone.trim()) nextErrors.phone = 'Nomor HP wajib diisi.'
  if (!form.plate.trim()) nextErrors.plate = 'Plat nomor wajib diisi.'
  if (!form.model.trim()) nextErrors.model = 'Model kendaraan wajib diisi.'
  return nextErrors
}

export default function CustomerForm({
  formId,
  onSubmit,
  autoFocus = true,
}) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})

  function handleChange(event) {
    const { name, value } = event.target
    setForm((previous) => ({ ...previous, [name]: value }))
    setErrors((previous) => {
      if (!previous[name]) return previous
      const next = { ...previous }
      delete next[name]
      return next
    })
  }

  function handleSubmit(event) {
    event.preventDefault()

    const nextErrors = validateCustomer(form)
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    onSubmit({
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      vehicle: {
        plate: form.plate.trim().toUpperCase(),
        model: form.model.trim(),
        year: form.year ? Number(form.year) : null,
      },
      notes: '',
    })
  }

  return (
    <form id={formId} className="form-grid" onSubmit={handleSubmit}>
      <label className={`form-field ${errors.name ? 'has-error' : ''}`}>
        <span>Nama lengkap</span>
        <input
          name="name"
          value={form.name}
          onChange={handleChange}
          placeholder="Nama pelanggan"
          autoFocus={autoFocus}
          required
        />
        {errors.name && <small className="form-hint-error">{errors.name}</small>}
      </label>

      <label className={`form-field ${errors.phone ? 'has-error' : ''}`}>
        <span>Nomor HP</span>
        <input
          name="phone"
          value={form.phone}
          onChange={handleChange}
          placeholder="0812-3456-7890"
          inputMode="tel"
          required
        />
        {errors.phone && (
          <small className="form-hint-error">{errors.phone}</small>
        )}
      </label>

      <label className="form-field">
        <span>Email (opsional)</span>
        <input
          type="email"
          name="email"
          value={form.email}
          onChange={handleChange}
          placeholder="nama@email.com"
        />
      </label>

      <label className="form-field">
        <span>Alamat (opsional)</span>
        <input
          name="address"
          value={form.address}
          onChange={handleChange}
          placeholder="Alamat pelanggan"
        />
      </label>

      <div className="form-divider form-field-full">
        <CarIcon size={16} /> Data kendaraan
      </div>

      <label className={`form-field ${errors.plate ? 'has-error' : ''}`}>
        <span>Plat nomor</span>
        <input
          name="plate"
          value={form.plate}
          onChange={handleChange}
          placeholder="B 1234 XYZ"
          required
        />
        {errors.plate && (
          <small className="form-hint-error">{errors.plate}</small>
        )}
      </label>

      <label className={`form-field ${errors.model ? 'has-error' : ''}`}>
        <span>Model kendaraan</span>
        <input
          name="model"
          value={form.model}
          onChange={handleChange}
          placeholder="Toyota Avanza"
          required
        />
        {errors.model && (
          <small className="form-hint-error">{errors.model}</small>
        )}
      </label>

      <label className="form-field">
        <span>Tahun (opsional)</span>
        <input
          type="number"
          name="year"
          min="1980"
          max={CURRENT_YEAR + 1}
          value={form.year}
          onChange={handleChange}
          placeholder="2020"
        />
      </label>
    </form>
  )
}
