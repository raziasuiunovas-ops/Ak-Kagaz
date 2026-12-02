import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsApi, type StoreSetting } from '@/services/settings.api';
import { useToast } from '@/contexts/ToastContext';
import styles from './SettingsPage.module.css';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings', 'all'],
    queryFn: settingsApi.getAll,
  });

  const updateMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      settingsApi.update(key, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      showToast({ type: 'success', message: 'Настройка обновлена' });
      setEditingKey(null);
      setEditValue('');
    },
    onError: () => {
      showToast({ type: 'error', message: 'Ошибка при обновлении настройки' });
    },
  });

  const handleEdit = (setting: StoreSetting) => {
    setEditingKey(setting.key);
    setEditValue(setting.value);
  };

  const handleSave = (key: string) => {
    updateMutation.mutate({ key, value: editValue });
  };

  const handleCancel = () => {
    setEditingKey(null);
    setEditValue('');
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Настройки сайта</h1>
        <p>Загрузка...</p>
      </div>
    );
  }

  const groupedSettings = {
    contact: settings?.filter(s => s.key.startsWith('site.')) || [],
    social: settings?.filter(s => s.key.startsWith('social.')) || [],
  };

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Настройки сайта</h1>
      
      <div className={styles.sections}>
        {/* Contact Information Section */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Контактная информация</h2>
          <div className={styles.settingsList}>
            {groupedSettings.contact.map((setting) => (
              <div key={setting.key} className={styles.settingItem}>
                <div className={styles.settingInfo}>
                  <div className={styles.settingKey}>{setting.key}</div>
                  {setting.description && (
                    <div className={styles.settingDescription}>{setting.description}</div>
                  )}
                </div>
                
                {editingKey === setting.key ? (
                  <div className={styles.editForm}>
                    <input
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className={styles.input}
                      autoFocus
                    />
                    <div className={styles.editActions}>
                      <button
                        onClick={() => handleSave(setting.key)}
                        className={styles.saveBtn}
                        disabled={updateMutation.isPending}
                      >
                        Сохранить
                      </button>
                      <button
                        onClick={handleCancel}
                        className={styles.cancelBtn}
                        disabled={updateMutation.isPending}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={styles.valueDisplay}>
                    <span className={styles.value}>{setting.value}</span>
                    <button
                      onClick={() => handleEdit(setting)}
                      className={styles.editBtn}
                    >
                      Изменить
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Social Media Section */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Социальные сети</h2>
          <div className={styles.settingsList}>
            {groupedSettings.social.map((setting) => (
              <div key={setting.key} className={styles.settingItem}>
                <div className={styles.settingInfo}>
                  <div className={styles.settingKey}>{setting.key}</div>
                  {setting.description && (
                    <div className={styles.settingDescription}>{setting.description}</div>
                  )}
                </div>
                
                {editingKey === setting.key ? (
                  <div className={styles.editForm}>
                    <input
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className={styles.input}
                      autoFocus
                    />
                    <div className={styles.editActions}>
                      <button
                        onClick={() => handleSave(setting.key)}
                        className={styles.saveBtn}
                        disabled={updateMutation.isPending}
                      >
                        Сохранить
                      </button>
                      <button
                        onClick={handleCancel}
                        className={styles.cancelBtn}
                        disabled={updateMutation.isPending}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={styles.valueDisplay}>
                    <span className={styles.value}>{setting.value}</span>
                    <button
                      onClick={() => handleEdit(setting)}
                      className={styles.editBtn}
                    >
                      Изменить
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
