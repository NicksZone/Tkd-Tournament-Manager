import { useState, useCallback } from 'react';

/**
 * Generic form state hook.
 * @param {Object} initial - initial form values
 * @returns {{ form: Object, setForm: Function, handleChange: Function, reset: Function }}
 */
export function useForm(initial = {}) {
  const [form, setForm] = useState({ ...initial });

  const handleChange = useCallback((e) => {
    const { name, value, type } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value,
    }));
  }, []);

  const reset = useCallback(() => setForm({ ...initial }), []); // eslint-disable-line react-hooks/exhaustive-deps

  return { form, setForm, handleChange, reset };
}
