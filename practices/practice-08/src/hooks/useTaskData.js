import { useState, useEffect, useRef, useCallback } from 'react';

export function useTaskData({ api, filters }) {
  const [snapshot, setSnapshot] = useState({ tasks: [], categories: [], meta: { total: 0 } });
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [pending, setPending] = useState(false);

  const [revision, setRevision] = useState(0);

  const isMounted = useRef(false);
  const mutationControllerRef = useRef(null);
  const activeMutation = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      if (mutationControllerRef.current) {
        mutationControllerRef.current.abort();
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    setStatus('loading');
    setError(null);

    api.loadInitialData(filters, { signal: controller.signal })
      .then((data) => {
        if (!active) return;
        setSnapshot(data);
        setStatus('ready');
      })
      .catch((err) => {
        if (!active) return;
        if (err.kind === 'aborted') return;
        setError(err);
        setStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [api, filters.q, filters.completed, filters.priority, filters.categoryId, revision]);

  const refresh = useCallback(() => {
    setRevision((r) => r + 1);
  }, []);

  const mutate = async (operation) => {
    if (activeMutation.current || !isMounted.current) return false;

    activeMutation.current = true;
    setMutationError(null);
    setPending(true);

    const controller = new AbortController();
    mutationControllerRef.current = controller;

    try {
      await operation({ signal: controller.signal });
      if (!isMounted.current) return false;

      refresh();
      return true;
    } catch (err) {
      if (!isMounted.current) return false;
      setMutationError(err);
      return false;
    } finally {
      if (mutationControllerRef.current === controller) {
        mutationControllerRef.current = null;
      }
      activeMutation.current = false;
      if (isMounted.current) {
        setPending(false);
      }
    }
  };

  const saveTask = useCallback((id, value) => {
    return mutate(({ signal }) => {
      if (id === null) {
        return api.createTask(value, { signal });
      }
      return api.updateTask(id, value, { signal });
    });
  }, [api]);

  const toggleTask = useCallback((task) => {
    return mutate(({ signal }) => {
      return api.setTaskCompleted(task.id, !task.completed, { signal });
    });
  }, [api]);

  const deleteTask = useCallback((id) => {
    return mutate(({ signal }) => api.deleteTask(id, { signal }));
  }, [api]);

  const resetData = useCallback(() => {
    return mutate(({ signal }) => api.resetDemoData({ signal }));
  }, [api]);
  console.log('isLoading:', status === 'loading', '| tasks.length:', snapshot.tasks.length);
  return {
    snapshot,
    status,
    error,
    mutationError,
    pending,
    refresh,
    saveTask,
    toggleTask,
    deleteTask,
    resetData,
  };
}