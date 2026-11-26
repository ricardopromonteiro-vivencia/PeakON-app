import { useParams } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';

// Páginas de registo/histórico servem o PT (aluno vem do URL, /client/:id/...)
// e o aluno (o seu próprio registo, /me/...). Para o aluno ignora-se sempre o URL.
export function useTargetClient() {
  const { id } = useParams();
  const { userProfile } = useAppStore();
  const isClient = userProfile?.role === 'client';

  return {
    isClient,
    clientId: isClient ? userProfile?.linked_client_id : id,
    // Para onde voltar depois de guardar
    homePath: isClient ? '/' : `/client/${id}`,
  };
}
