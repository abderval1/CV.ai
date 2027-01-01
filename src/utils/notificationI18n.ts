import { SiteLanguageCode } from '../i18n/siteTranslations';
import { UserNotificationItem } from '../types/cv';

const SUPPORTED_LANGS: readonly SiteLanguageCode[] = ['pt', 'en', 'es', 'fr', 'de', 'it', 'zh'];

export function normalizeSiteLang(raw?: string | null): SiteLanguageCode {
  const code = String(raw || '')
    .trim()
    .toLowerCase()
    .slice(0, 2);
  return (SUPPORTED_LANGS as readonly string[]).includes(code) ? (code as SiteLanguageCode) : 'en';
}

export function getActiveSiteLanguage(): SiteLanguageCode {
  if (typeof document !== 'undefined' && document.documentElement?.lang) {
    const docLang = document.documentElement.lang.trim().toLowerCase().slice(0, 2);
    if ((SUPPORTED_LANGS as readonly string[]).includes(docLang)) {
      return docLang as SiteLanguageCode;
    }
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const stored = localStorage.getItem('site_ui_language');
      if (stored) return normalizeSiteLang(stored);
    } catch {
      // ignore storage errors
    }
  }
  return 'en';
}

export function getNotificationLocale(lang: SiteLanguageCode): string {
  switch (lang) {
    case 'pt':
      return 'pt-PT';
    case 'es':
      return 'es-ES';
    case 'fr':
      return 'fr-FR';
    case 'de':
      return 'de-DE';
    case 'it':
      return 'it-IT';
    case 'zh':
      return 'zh-CN';
    default:
      return 'en-US';
  }
}

export function pickByLang(
  lang: SiteLanguageCode,
  map: Record<SiteLanguageCode, string>
): string {
  return map[lang] || map.en;
}

export function getNotificationFallbackCopy(lang: SiteLanguageCode) {
  return {
    defaultTitle: pickByLang(lang, {
      pt: 'Notificação',
      en: 'Notification',
      es: 'Notificación',
      fr: 'Notification',
      de: 'Benachrichtigung',
      it: 'Notifica',
      zh: '系统通知'
    }),
    defaultMessage: pickByLang(lang, {
      pt: 'Atualização concluída na sua conta.',
      en: 'Update completed on your account.',
      es: 'Actualización completada en tu cuenta.',
      fr: 'Mise à jour effectuée sur votre compte.',
      de: 'Aktualisierung in Ihrem Konto abgeschlossen.',
      it: 'Aggiornamento completato sul tuo account.',
      zh: '您的账户更新已完成。'
    }),
    broadcastError: pickByLang(lang, {
      pt: 'Falha ao enviar comunicado para utilizadores.',
      en: 'Failed to send announcement to users.',
      es: 'No se pudo enviar el anuncio a los usuarios.',
      fr: 'Échec de l’envoi de l’annonce aux utilisateurs.',
      de: 'Ankündigung konnte nicht an Benutzer gesendet werden.',
      it: 'Impossibile inviare l’annuncio agli utenti.',
      zh: '向用户发送系统公告失败。'
    }),
    resumeUpdatedTitle: pickByLang(lang, {
      pt: 'Currículo Atualizado na Biblioteca',
      en: 'Resume Updated in Library',
      es: 'Currículum Actualizado en la Biblioteca',
      fr: 'CV mis à jour dans la bibliothèque',
      de: 'Lebenslauf in der Bibliothek aktualisiert',
      it: 'CV aggiornato nella libreria',
      zh: '云端简历库已更新'
    }),
    resumeUpdatedMessage: (title: string) =>
      pickByLang(lang, {
        pt: `A versão "${title}" foi guardada e sincronizada com sucesso na sua conta.`,
        en: `The version "${title}" has been saved and synced to your account.`,
        es: `La versión "${title}" se guardó y sincronizó correctamente en tu cuenta.`,
        fr: `La version « ${title} » a été enregistrée et synchronisée avec votre compte.`,
        de: `Die Version „${title}“ wurde gespeichert und mit Ihrem Konto synchronisiert.`,
        it: `La versione "${title}" è stata salvata e sincronizzata nel tuo account.`,
        zh: `版本《${title}》已成功保存并同步至您的云端账户。`
      })
  };
}

/**
 * Translates well-known system/server notification titles and messages into the
 * currently selected site language so both new and previously stored notifications
 * always match the user's active UI language.
 */
export function localizeNotificationItem(
  item: Pick<UserNotificationItem, 'title' | 'message' | 'eventType' | 'targetResource'>,
  lang: SiteLanguageCode
): { title: string; message: string } {
  const rawTitle = String(item.title || '').trim();
  const rawMessage = String(item.message || '').trim();
  const p = (map: Record<SiteLanguageCode, string>) => map[lang] || map.en;

  let title = rawTitle;
  let message = rawMessage;

  // 1. Resume updated in library
  const resumeSavedMatch =
    rawMessage.match(/A versão "([^"]+)" foi guardada/i) ||
    rawMessage.match(/The version "([^"]+)" has been saved/i) ||
    rawMessage.match(/La versión "([^"]+)" se guardó/i) ||
    rawMessage.match(/La version « ([^»]+) » a été enregistrée/i) ||
    rawMessage.match(/Die Version „([^“]+)” wurde gespeichert/i) ||
    rawMessage.match(/La versione "([^"]+)" è stata salvata/i);
  if (
    /^(Currículo Atualizado na Biblioteca|Resume Updated in Library|Currículum Actualizado en la Biblioteca|CV mis à jour dans la bibliothèque|Lebenslauf in der Bibliothek aktualisiert|CV aggiornato nella libreria)$/i.test(
      rawTitle
    )
  ) {
    title = getNotificationFallbackCopy(lang).resumeUpdatedTitle;
    if (resumeSavedMatch?.[1]) {
      message = getNotificationFallbackCopy(lang).resumeUpdatedMessage(resumeSavedMatch[1]);
    }
    return { title, message };
  }

  // 2. Password updated
  if (
    /^(Palavra-passe atualizada|Password updated|Contraseña actualizada|Mot de passe mis à jour|Passwort aktualisiert|Password aggiornata)$/i.test(
      rawTitle
    )
  ) {
    return {
      title: p({
        pt: 'Palavra-passe atualizada',
        en: 'Password updated',
        es: 'Contraseña actualizada',
        fr: 'Mot de passe mis à jour',
        de: 'Passwort aktualisiert',
        it: 'Password aggiornata',
        zh: '密码已更新'
      }),
      message: p({
        pt: 'A palavra-passe da sua conta ResumeSpec foi alterada com sucesso.',
        en: 'Your ResumeSpec account password has been changed successfully.',
        es: 'La contraseña de tu cuenta ResumeSpec se cambió correctamente.',
        fr: 'Le mot de passe de votre compte ResumeSpec a été modifié avec succès.',
        de: 'Das Passwort Ihres ResumeSpec-Kontos wurde erfolgreich geändert.',
        it: 'La password del tuo account ResumeSpec è stata modificata con successo.',
        zh: '您的 ResumeSpec 账户密码已成功修改。'
      })
    };
  }

  // 3. Password reset
  if (
    /^(Palavra-passe redefinida|Password reset|Contraseña restablecida|Mot de passe réinitialisé|Passwort zurückgesetzt|Password reimpostata)$/i.test(
      rawTitle
    )
  ) {
    return {
      title: p({
        pt: 'Palavra-passe redefinida',
        en: 'Password reset',
        es: 'Contraseña restablecida',
        fr: 'Mot de passe réinitialisé',
        de: 'Passwort zurückgesetzt',
        it: 'Password reimpostata',
        zh: '密码已重置'
      }),
      message: p({
        pt: 'A sua palavra-passe foi redefinida com sucesso.',
        en: 'Your password has been reset successfully.',
        es: 'Tu contraseña se ha restablecido correctamente.',
        fr: 'Votre mot de passe a été réinitialisé avec succès.',
        de: 'Ihr Passwort wurde erfolgreich zurückgesetzt.',
        it: 'La tua password è stata reimpostata con successo.',
        zh: '您的登录密码已成功重置。'
      })
    };
  }

  // 4. Plan activated / renewed
  const planMatch = rawTitle.match(
    /^(?:Plano|Plan|Forfait|Tarif|Piano)\s+(.+?)\s+(ativado!?|renovado!?|activated!?|renewed!?|activado!?|renovado!?|activé!?|renouvelé!?|aktiviert!?|verlängert!?|attivato!?|rinnovato!?)$/i
  );
  if (planMatch) {
    const planLabel = planMatch[1].trim();
    const isRenewal = /renov|renew|renouvel|verläng|rinnov/i.test(planMatch[2]);
    const expMatch = rawMessage.match(/(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})/);
    const orderMatch = rawMessage.match(/\b(RS-[A-Z0-9-]+|ORD-[A-Z0-9-]+)\b/i);
    const orderRef = orderMatch ? ` ${orderMatch[1]}` : '';
    title = isRenewal
      ? p({
          pt: `Plano ${planLabel} renovado`,
          en: `${planLabel} Plan renewed`,
          es: `Plan ${planLabel} renovado`,
          fr: `Forfait ${planLabel} renouvelé`,
          de: `${planLabel}-Tarif verlängert`,
          it: `Piano ${planLabel} rinnovato`,
          zh: `${planLabel} 方案已续订`
        })
      : p({
          pt: `Plano ${planLabel} ativado!`,
          en: `${planLabel} Plan activated!`,
          es: `¡Plan ${planLabel} activado!`,
          fr: `Forfait ${planLabel} activé !`,
          de: `${planLabel}-Tarif aktiviert!`,
          it: `Piano ${planLabel} attivato!`,
          zh: `${planLabel} 方案已激活！`
        });
    message = expMatch
      ? p({
          pt: `Subscrição${orderRef} ativa até ${expMatch[1]}. Todas as ferramentas do plano ${planLabel} estão disponíveis.`,
          en: `Subscription${orderRef} active until ${expMatch[1]}. All ${planLabel} tools are unlocked.`,
          es: `Suscripción${orderRef} activa hasta ${expMatch[1]}. Todas las herramientas del plan ${planLabel} están disponibles.`,
          fr: `Abonnement${orderRef} actif jusqu’au ${expMatch[1]}. Tous les outils ${planLabel} sont disponibles.`,
          de: `Abonnement${orderRef} aktiv bis ${expMatch[1]}. Alle ${planLabel}-Tools sind freigeschaltet.`,
          it: `Abbonamento${orderRef} attivo fino al ${expMatch[1]}. Tutti gli strumenti ${planLabel} sono disponibili.`,
          zh: `您的订阅${orderRef}有效期至 ${expMatch[1]}，${planLabel} 全部工具现已解锁。`
        })
      : p({
          pt: `Subscrição${orderRef} confirmada. Todas as ferramentas do plano ${planLabel} estão desbloqueadas.`,
          en: `Subscription${orderRef} confirmed. All ${planLabel} tools are unlocked.`,
          es: `Suscripción${orderRef} confirmada. Todas las herramientas del plan ${planLabel} están desbloqueadas.`,
          fr: `Abonnement${orderRef} confirmé. Tous les outils ${planLabel} sont débloqués.`,
          de: `Abonnement${orderRef} bestätigt. Alle ${planLabel}-Tools sind freigeschaltet.`,
          it: `Abbonamento${orderRef} confermato. Tutti gli strumenti ${planLabel} sono sbloccati.`,
          zh: `您的订阅${orderRef}已确认生效，${planLabel} 全部工具现已解锁。`
        });
    return { title, message };
  }

  // 5. Pending order received
  const orderPendingMatch = rawTitle.match(
    /^(?:Pedido|Order|Commande|Bestellung|Ordine)\s+([A-Z0-9-]+)\s+(?:recebido|received|recibido|reçu|erhalten|ricevuto)$/i
  );
  if (orderPendingMatch) {
    const orderNumber = orderPendingMatch[1];
    const methodMatch = rawMessage.match(/\(([^)]+)\)/);
    const methodLabel = methodMatch?.[1] || 'PIX / IBAN';
    return {
      title: p({
        pt: `Pedido ${orderNumber} recebido`,
        en: `Order ${orderNumber} received`,
        es: `Pedido ${orderNumber} recibido`,
        fr: `Commande ${orderNumber} reçue`,
        de: `Bestellung ${orderNumber} eingegangen`,
        it: `Ordine ${orderNumber} ricevuto`,
        zh: `已收到订单 ${orderNumber}`
      }),
      message: p({
        pt: `O seu pagamento (${methodLabel}) está em conferência. Avisaremos por e-mail assim que o plano for ativado.`,
        en: `Your payment (${methodLabel}) is being verified. We will email you as soon as your plan is activated.`,
        es: `Tu pago (${methodLabel}) está en revisión. Te avisaremos por correo en cuanto se active tu plan.`,
        fr: `Votre paiement (${methodLabel}) est en cours de vérification. Nous vous préviendrons par e-mail dès l’activation.`,
        de: `Ihre Zahlung (${methodLabel}) wird geprüft. Wir informieren Sie per E-Mail, sobald Ihr Tarif aktiv ist.`,
        it: `Il tuo pagamento (${methodLabel}) è in verifica. Ti avviseremo via email appena il piano sarà attivo.`,
        zh: `您的付款（${methodLabel}）正在核验中，方案开通后我们将第一时间发邮件通知您。`
      })
    };
  }

  // 6. Admin pending receipt alert
  const adminPendingMatch = rawTitle.match(
    /^(?:Novo comprovativo pendente|New pending receipt|Nuevo comprobante pendiente|Nouveau justificatif en attente|Neuer ausstehender Beleg|Nuova ricevuta in sospeso):\s*(.+)$/i
  );
  if (adminPendingMatch) {
    return {
      title: p({
        pt: `Novo comprovativo pendente: ${adminPendingMatch[1]}`,
        en: `New pending receipt: ${adminPendingMatch[1]}`,
        es: `Nuevo comprobante pendiente: ${adminPendingMatch[1]}`,
        fr: `Nouveau justificatif en attente : ${adminPendingMatch[1]}`,
        de: `Neuer ausstehender Beleg: ${adminPendingMatch[1]}`,
        it: `Nuova ricevuta in sospeso: ${adminPendingMatch[1]}`,
        zh: `新待审付款凭证：${adminPendingMatch[1]}`
      }),
      message: rawMessage
        .replace(/Aguarda revisão e ativação no Painel Admin\.?/i, p({
          pt: 'Aguarda revisão e ativação no Painel Admin.',
          en: 'Awaiting review and activation in the Admin Panel.',
          es: 'Pendiente de revisión y activación en el Panel Admin.',
          fr: 'En attente de vérification et d’activation dans le panneau admin.',
          de: 'Wartet auf Prüfung und Aktivierung im Admin-Panel.',
          it: 'In attesa di verifica e attivazione nel Pannello Admin.',
          zh: '等待在管理后台审核并开通。'
        }))
        .replace(/\bsubmeteu\b/i, p({
          pt: 'submeteu',
          en: 'submitted',
          es: 'envió',
          fr: 'a envoyé',
          de: 'hat eingereicht',
          it: 'ha inviato',
          zh: '提交了'
        }))
    };
  }

  // 7. Subscription canceled / ended
  if (/^(Subscrição cancelada|Subscription canceled|Suscripción cancelada|Abonnement annulé|Abonnement gekündigt|Abbonamento annullato)$/i.test(rawTitle)) {
    const dateMatch = rawMessage.match(/(\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2})/);
    return {
      title: p({
        pt: 'Subscrição cancelada',
        en: 'Subscription canceled',
        es: 'Suscripción cancelada',
        fr: 'Abonnement annulé',
        de: 'Abonnement gekündigt',
        it: 'Abbonamento annullato',
        zh: '订阅已取消'
      }),
      message: dateMatch
        ? p({
            pt: `Renovação automática cancelada. O seu acesso pago continua ativo até ${dateMatch[1]}.`,
            en: `Auto-renewal canceled. Your paid access remains active until ${dateMatch[1]}.`,
            es: `Renovación automática cancelada. Tu acceso pago sigue activo hasta ${dateMatch[1]}.`,
            fr: `Renouvellement automatique annulé. Votre accès payant reste actif jusqu’au ${dateMatch[1]}.`,
            de: `Automatische Verlängerung gekündigt. Ihr bezahlter Zugang bleibt bis ${dateMatch[1]} aktiv.`,
            it: `Rinnovo automatico annullato. Il tuo accesso a pagamento resta attivo fino al ${dateMatch[1]}.`,
            zh: `自动续费已取消，您的会员权益将继续有效至 ${dateMatch[1]}。`
          })
        : p({
            pt: 'Renovação automática cancelada. Não haverá novas cobranças.',
            en: 'Auto-renewal canceled. There will be no further charges.',
            es: 'Renovación automática cancelada. No habrá más cobros.',
            fr: 'Renouvellement automatique annulé. Il n’y aura plus de prélèvements.',
            de: 'Automatische Verlängerung gekündigt. Es erfolgen keine weiteren Abbuchungen.',
            it: 'Rinnovo automatico annullato. Non ci saranno ulteriori addebiti.',
            zh: '自动续费已取消，后续不会再产生扣款。'
          })
    };
  }

  if (/^(Subscrição encerrada|Subscription ended|Suscripción finalizada|Abonnement terminé|Abonnement beendet|Abbonamento terminato)$/i.test(rawTitle)) {
    return {
      title: p({
        pt: 'Subscrição encerrada',
        en: 'Subscription ended',
        es: 'Suscripción finalizada',
        fr: 'Abonnement terminé',
        de: 'Abonnement beendet',
        it: 'Abbonamento terminato',
        zh: '订阅已到期'
      }),
      message: p({
        pt: 'A sua subscrição foi encerrada. Os seus currículos continuam salvos e pode reativar quando desejar.',
        en: 'Your subscription has ended. Your resumes remain saved and you can reactivate anytime.',
        es: 'Tu suscripción ha finalizado. Tus currículums siguen guardados y puedes reactivarla cuando quieras.',
        fr: 'Votre abonnement est terminé. Vos CV restent sauvegardés et vous pouvez réactiver à tout moment.',
        de: 'Ihr Abonnement wurde beendet. Ihre Lebensläufe bleiben gespeichert und Sie können jederzeit reaktivieren.',
        it: 'Il tuo abbonamento è terminato. I tuoi CV restano salvati e puoi riattivarlo quando vuoi.',
        zh: '您的订阅已结束，所有已保存简历均安全保留，随时可重新开通恢复使用。'
      })
    };
  }

  // 8. Payment failed
  if (/^(Falha na cobrança da subscrição|Subscription payment failed|Fallo en el cobro de la suscripción|Échec du paiement de l’abonnement|Zahlung für Abonnement fehlgeschlagen|Pagamento dell’abbonamento non riuscito)$/i.test(rawTitle)) {
    return {
      title: p({
        pt: 'Falha na cobrança da subscrição',
        en: 'Subscription payment failed',
        es: 'Fallo en el cobro de la suscripción',
        fr: 'Échec du paiement de l’abonnement',
        de: 'Zahlung für Abonnement fehlgeschlagen',
        it: 'Pagamento dell’abbonamento non riuscito',
        zh: '订阅续费扣款失败'
      }),
      message: p({
        pt: 'O pagamento automático foi recusado pelo emissor. Atualize o cartão no seu perfil para manter o acesso.',
        en: 'Your automatic payment was declined by the issuer. Update your card in your profile to keep access.',
        es: 'El pago automático fue rechazado por el emisor. Actualiza tu tarjeta en tu perfil para mantener el acceso.',
        fr: 'Le paiement automatique a été refusé. Mettez à jour votre carte dans votre profil pour conserver l’accès.',
        de: 'Die automatische Zahlung wurde abgelehnt. Aktualisieren Sie Ihre Karte im Profil, um den Zugang zu behalten.',
        it: 'Il pagamento automatico è stato rifiutato. Aggiorna la carta nel profilo per mantenere l’accesso.',
        zh: '您的自动续费付款被发卡行拒绝，请在个人资料中更新付款卡以保留会员权益。'
      })
    };
  }

  // 9. Refund processed / order refund
  const refundOrderMatch = rawTitle.match(
    /^(?:Reembolso do pedido|Refund for order|Reembolso del pedido|Remboursement de la commande|Erstattung für Bestellung|Rimborso per l’ordine)\s+([A-Z0-9-]+)$/i
  );
  if (refundOrderMatch) {
    return {
      title: p({
        pt: `Reembolso do pedido ${refundOrderMatch[1]}`,
        en: `Refund for order ${refundOrderMatch[1]}`,
        es: `Reembolso del pedido ${refundOrderMatch[1]}`,
        fr: `Remboursement de la commande ${refundOrderMatch[1]}`,
        de: `Erstattung für Bestellung ${refundOrderMatch[1]}`,
        it: `Rimborso per l’ordine ${refundOrderMatch[1]}`,
        zh: `订单 ${refundOrderMatch[1]} 已退款`
      }),
      message: p({
        pt: 'O reembolso da sua subscrição foi confirmado pela administração.',
        en: 'Your subscription refund has been confirmed by our team.',
        es: 'El reembolso de tu suscripción ha sido confirmado por nuestro equipo.',
        fr: 'Le remboursement de votre abonnement a été confirmé par notre équipe.',
        de: 'Die Erstattung Ihres Abonnements wurde von unserem Team bestätigt.',
        it: 'Il rimborso del tuo abbonamento è stato confermato dal nostro team.',
        zh: '我们的管理团队已确认处理您的订阅退款。'
      })
    };
  }
  if (/^(Reembolso processado|Refund processed|Reembolso procesado|Remboursement effectué|Erstattung verarbeitet|Rimborso elaborato)$/i.test(rawTitle)) {
    const orderMatch = rawMessage.match(/\b(RS-[A-Z0-9-]+|ORD-[A-Z0-9-]+)\b/i);
    return {
      title: p({
        pt: 'Reembolso processado',
        en: 'Refund processed',
        es: 'Reembolso procesado',
        fr: 'Remboursement effectué',
        de: 'Erstattung verarbeitet',
        it: 'Rimborso elaborato',
        zh: '退款已处理'
      }),
      message: orderMatch
        ? p({
            pt: `O reembolso do pedido ${orderMatch[1]} foi registado.`,
            en: `The refund for order ${orderMatch[1]} has been recorded.`,
            es: `El reembolso del pedido ${orderMatch[1]} ha sido registrado.`,
            fr: `Le remboursement de la commande ${orderMatch[1]} a été enregistré.`,
            de: `Die Erstattung für Bestellung ${orderMatch[1]} wurde verbucht.`,
            it: `Il rimborso per l’ordine ${orderMatch[1]} è stato registrato.`,
            zh: `订单 ${orderMatch[1]} 的退款记录已完成登记。`
          })
        : p({
            pt: 'O reembolso da sua fatura foi registado.',
            en: 'The refund for your invoice has been recorded.',
            es: 'El reembolso de tu factura ha sido registrado.',
            fr: 'Le remboursement de votre facture a été enregistré.',
            de: 'Die Erstattung für Ihre Rechnung wurde verbucht.',
            it: 'Il rimborso per la tua fattura è stato registrato.',
            zh: '您的账单退款已登记完成。'
          })
    };
  }

  // 10. JSON backup exported
  if (/^(Backup JSON Exportado!?|JSON Backup Exported!?|Copia JSON Exportada!?|Sauvegarde JSON exportée!?|JSON-Backup exportiert!?|Backup JSON esportato!?)$/i.test(rawTitle)) {
    const fileMatch = rawMessage.match(/([\w-]+\.json)/i);
    const filename = fileMatch?.[1] || 'resume_backup.json';
    return {
      title: p({
        pt: 'Backup JSON Exportado',
        en: 'JSON Backup Exported',
        es: 'Copia JSON Exportada',
        fr: 'Sauvegarde JSON exportée',
        de: 'JSON-Backup exportiert',
        it: 'Backup JSON esportato',
        zh: 'JSON 备份已导出'
      }),
      message: p({
        pt: `Ficheiro ${filename} descarregado com sucesso.`,
        en: `${filename} downloaded successfully.`,
        es: `Archivo ${filename} descargado correctamente.`,
        fr: `Fichier ${filename} téléchargé avec succès.`,
        de: `Datei ${filename} erfolgreich heruntergeladen.`,
        it: `File ${filename} scaricato con successo.`,
        zh: `文件 ${filename} 已成功下载。`
      })
    };
  }

  // 11. Job digest notifications
  const digestCountMatch = rawTitle.match(
    /^(\d+)\s+(?:nova[s]?\s+vaga[s]?\s+para o seu CV|new job[s]?\s+match your CV|nueva[s]?\s+vacante[s]?\s+para tu CV|nouvelle[s]?\s+offre[s]?\s+pour votre CV|neue[r]?\s+Job[s]?\s+für Ihren Lebenslauf|nuova[e]?\s+offerta[e]?\s+per il tuo CV)$/i
  );
  if (digestCountMatch) {
    const n = Number(digestCountMatch[1]);
    title = p({
      pt: `${n} nova${n === 1 ? '' : 's'} vaga${n === 1 ? '' : 's'} para o seu CV`,
      en: `${n} new job${n === 1 ? '' : 's'} match your CV`,
      es: `${n} nueva${n === 1 ? '' : 's'} vacante${n === 1 ? '' : 's'} para tu CV`,
      fr: `${n} nouvelle${n === 1 ? '' : 's'} offre${n === 1 ? '' : 's'} pour votre CV`,
      de: `${n} neue${n === 1 ? 'r' : ''} Job${n === 1 ? '' : 's'} für Ihren Lebenslauf`,
      it: `${n} nuova${n === 1 ? '' : 'e'} offerta${n === 1 ? '' : 'e'} per il tuo CV`,
      zh: `发现 ${n} 个与您简历匹配的新职位`
    });
    const ctaSuffix = p({
      pt: 'Clique para abrir o painel de Vagas e adaptar o seu CV.',
      en: 'Click to open the Jobs panel and tailor your resume.',
      es: 'Haz clic para abrir el panel de Vacantes y adaptar tu CV.',
      fr: 'Cliquez pour ouvrir les Offres et adapter votre CV.',
      de: 'Klicken Sie, um die Jobs zu öffnen und Ihren Lebenslauf anzupassen.',
      it: 'Clicca per aprire il pannello Offerte e adattare il tuo CV.',
      zh: '点击打开职位面板并一键定制您的简历。'
    });
    message = rawMessage.replace(
      /(Clique para abrir o painel de Vagas e adaptar o seu CV\.|Click to open the Jobs panel and tailor your resume\.|Haz clic para abrir el panel de Vacantes y adaptar tu CV\.|Cliquez pour ouvrir les Offres et adapter votre CV\.|Klicken Sie, um die Jobs zu öffnen und Ihren Lebenslauf anzupassen\.|Clicca per aprire il pannello Offerte e adattare il tuo CV\.)$/i,
      ctaSuffix
    );
    return { title, message };
  }

  return { title, message };
}

export function localizeBannerActionLabel(
  rawLabel: string | undefined,
  lang: SiteLanguageCode
): string | undefined {
  if (!rawLabel) return undefined;
  const label = rawLabel.trim();
  if (!label) return undefined;
  const p = (map: Record<SiteLanguageCode, string>) => map[lang] || map.en;

  if (/^(Abrir Estúdio|Abrir Estudio|Open Studio|Ouvrir le Studio|Studio öffnen|Apri Studio)$/i.test(label)) {
    return p({
      pt: 'Abrir Estúdio',
      en: 'Open Studio',
      es: 'Abrir Estudio',
      fr: 'Ouvrir le Studio',
      de: 'Studio öffnen',
      it: 'Apri Studio',
      zh: '打开工作台'
    });
  }
  if (/^(Ver Planos|Ver Planes|View Plans|Voir les offres|Tarife ansehen|Vedi Piani)$/i.test(label)) {
    return p({
      pt: 'Ver Planos',
      en: 'View Plans',
      es: 'Ver Planes',
      fr: 'Voir les offres',
      de: 'Tarife ansehen',
      it: 'Vedi Piani',
      zh: '查看会员方案'
    });
  }
  if (/^(Ativar Acesso|Activar Acceso|Activate Access|Activer l’accès|Zugang aktivieren|Attiva Accesso)$/i.test(label)) {
    return p({
      pt: 'Ativar Acesso',
      en: 'Activate Access',
      es: 'Activar Acceso',
      fr: 'Activer l’accès',
      de: 'Zugang aktivieren',
      it: 'Attiva Accesso',
      zh: '激活权限'
    });
  }
  if (/^(Testar Grátis|Probar Gratis|Try Free|Essayer gratuitement|Kostenlos testen|Prova Gratis)$/i.test(label)) {
    return p({
      pt: 'Testar Grátis',
      en: 'Try Free',
      es: 'Probar Gratis',
      fr: 'Essayer gratuitement',
      de: 'Kostenlos testen',
      it: 'Prova Gratis',
      zh: '免费试用'
    });
  }
  if (/^(Começar Agora|Empezar Ahora|Get Started|Commencer|Jetzt starten|Inizia Ora)$/i.test(label)) {
    return p({
      pt: 'Começar Agora',
      en: 'Get Started',
      es: 'Empezar Ahora',
      fr: 'Commencer',
      de: 'Jetzt starten',
      it: 'Inizia Ora',
      zh: '立即开始'
    });
  }
  if (/^(Saber Mais|Saiba Mais|Más Información|Learn More|En savoir plus|Mehr erfahren|Scopri di più)$/i.test(label)) {
    return p({
      pt: 'Saber Mais',
      en: 'Learn More',
      es: 'Más Información',
      fr: 'En savoir plus',
      de: 'Mehr erfahren',
      it: 'Scopri di più',
      zh: '了解更多'
    });
  }
  if (/^(Atualizar Plano|Actualizar Plan|Upgrade Plan|Passer au Pro|Tarif upgraden|Aggiorna Piano)$/i.test(label)) {
    return p({
      pt: 'Atualizar Plano',
      en: 'Upgrade Plan',
      es: 'Actualizar Plan',
      fr: 'Passer au Pro',
      de: 'Tarif upgraden',
      it: 'Aggiorna Piano',
      zh: '升级方案'
    });
  }
  return label;
}

export function localizeBannerCopy(
  banner: { title: string; message: string; actionLabel?: string },
  lang: SiteLanguageCode
): { title: string; message: string; actionLabel?: string; matched: boolean } {
  const rawTitle = String(banner.title || '').trim();
  const rawMessage = String(banner.message || '').trim();
  const p = (map: Record<SiteLanguageCode, string>) => map[lang] || map.en;
  const translatedAction = localizeBannerActionLabel(banner.actionLabel, lang);

  // 1. ATS Radar Promo Banner ("Seu currículo passa nos robôs de recrutamento (ATS)?")
  if (
    /robôs de recrutamento|75%\s+dos\s+currículos\s+são\s+descartados|Radar ATS no Plano Pro/i.test(
      `${rawTitle} ${rawMessage}`
    )
  ) {
    return {
      title: p({
        pt: 'O seu currículo passa nos robôs de recrutamento (ATS)?',
        en: 'Does your resume pass recruitment bots (ATS)?',
        es: '¿Tu currículum pasa los filtros de reclutamiento (ATS)?',
        fr: 'Votre CV passe-t-il les robots de recrutement (ATS) ?',
        de: 'Besteht Ihr Lebenslauf die Recruiting-Bots (ATS)?',
        it: 'Il tuo CV supera i robot di selezione (ATS)?',
        zh: '您的简历能通过企业的 ATS 自动筛选机器人吗？'
      }),
      message: p({
        pt: '75% dos currículos são descartados antes de um humano ler. Desbloqueie o Radar ATS no Plano Pro e ajuste o seu CV exato para a vaga desejada em segundos.',
        en: '75% of resumes are rejected before a human reads them. Unlock ATS Radar on the Pro Plan and tailor your resume to your target job in seconds.',
        es: 'El 75% de los currículums son descartados antes de que los lea un humano. Desbloquea el Radar ATS en el Plan Pro y ajusta tu CV exacto al puesto en segundos.',
        fr: '75 % des CV sont écartés avant même d’être lus par un humain. Débloquez le Radar ATS avec le forfait Pro et adaptez votre CV au poste visé en quelques secondes.',
        de: '75 % der Lebensläufe werden aussortiert, bevor ein Mensch sie liest. Schalten Sie das ATS-Radar im Pro-Tarif frei und passen Sie Ihren Lebenslauf in Sekunden an die Stelle an.',
        it: 'Il 75% dei CV viene scartato prima che un umano lo legga. Sblocca il Radar ATS nel Piano Pro e adatta il tuo CV alla posizione desiderata in pochi secondi.',
        zh: '75% 的简历在进入人工阅读前就会被筛选系统过滤。开通专业版 Pro 解锁 ATS 雷达，几秒钟内按目标职位精准改写您的简历。'
      }),
      actionLabel: translatedAction,
      matched: true
    };
  }

  // 2. Annual Plan 20% OFF preset
  if (/CARREIRA20|-20%\s+no\s+Plano\s+Anual/i.test(`${rawTitle} ${rawMessage}`)) {
    return {
      title: p({
        pt: 'Oferta Limitada · -20% no Plano Anual',
        en: 'Limited Offer · 20% Off Annual Plan',
        es: 'Oferta Limitada · 20% de descuento en el Plan Anual',
        fr: 'Offre limitée · -20 % sur le forfait annuel',
        de: 'Zeitlich begrenztes Angebot · 20 % Rabatt im Jahrestarif',
        it: 'Offerta limitata · -20% sul Piano Annuale',
        zh: '限时优惠 · 年付套餐立减 20%'
      }),
      message: p({
        pt: 'Use o código CARREIRA20 no checkout para liberar exportação Word (.docx), Radar ATS e tradução em 5 idiomas.',
        en: 'Use code CARREIRA20 at checkout to unlock Word (.docx) export, ATS Radar, and 5-language translation.',
        es: 'Usa el código CARREIRA20 al pagar para desbloquear exportación Word (.docx), Radar ATS y traducción en 5 idiomas.',
        fr: 'Utilisez le code CARREIRA20 au paiement pour débloquer l’export Word (.docx), le Radar ATS et la traduction en 5 langues.',
        de: 'Verwenden Sie den Code CARREIRA20 beim Checkout für Word (.docx)-Export, ATS-Radar und Übersetzung in 5 Sprachen.',
        it: 'Usa il codice CARREIRA20 al checkout per sbloccare l’esportazione Word (.docx), il Radar ATS e la traduzione in 5 lingue.',
        zh: '结账时输入优惠码 CARREIRA20，即可解锁 Word (.docx) 导出、ATS 雷达及多语言互译。'
      }),
      actionLabel: translatedAction,
      matched: true
    };
  }

  // 3. International 5 Languages preset
  if (/Candidaturas Internacionais em 5 Idiomas/i.test(rawTitle)) {
    return {
      title: p({
        pt: 'Candidaturas Internacionais em 5 Idiomas',
        en: 'International Applications in 5 Languages',
        es: 'Candidaturas Internacionales en 5 Idiomas',
        fr: 'Candidatures internationales en 5 langues',
        de: 'Internationale Bewerbungen in 5 Sprachen',
        it: 'Candidature Internazionali in 5 Lingue',
        zh: '多语言国际求职一键翻译导出'
      }),
      message: p({
        pt: 'Converta o seu currículo e carta de apresentação entre Português, Inglês, Espanhol, Francês e Alemão preservando a formatação A4.',
        en: 'Translate your resume and cover letter between Portuguese, English, Spanish, French, and German while keeping exact A4 formatting.',
        es: 'Traduce tu currículum y carta de presentación entre portugués, inglés, español, francés y alemán manteniendo el formato A4.',
        fr: 'Traduisez votre CV et votre lettre de motivation entre portugais, anglais, espagnol, français et allemand en préservant le format A4.',
        de: 'Übersetzen Sie Lebenslauf und Anschreiben zwischen Portugiesisch, Englisch, Spanisch, Französisch und Deutsch im exakten A4-Format.',
        it: 'Traduci il tuo CV e lettera di presentazione tra portoghese, inglese, spagnolo, francese e tedesco mantenendo il formato A4.',
        zh: '支持将您的简历与求职信在中、英、葡、西、法、德六种语言间精准互译，并完整保留 A4 版式。'
      }),
      actionLabel: translatedAction,
      matched: true
    };
  }

  // 4. Pix payment preset
  if (/Pagamento Pix Disponível/i.test(rawTitle)) {
    return {
      title: p({
        pt: 'Pagamento Pix Disponível em Reais (BRL)',
        en: 'Pix Payment Available in BRL',
        es: 'Pago por Pix Disponible en Reales (BRL)',
        fr: 'Paiement Pix disponible en BRL',
        de: 'Pix-Zahlung in BRL verfügbar',
        it: 'Pagamento Pix disponibile in BRL',
        zh: '支持巴西雷亚尔 Pix 与全球银行卡支付'
      }),
      message: p({
        pt: 'Subscreva diretamente via QR Code Pix com confirmação administrativa rápida ou Cartão Internacional imediato.',
        en: 'Subscribe directly via Pix QR Code with fast confirmation or instant international card payment.',
        es: 'Suscríbete directamente mediante código QR Pix con confirmación rápida o tarjeta internacional al instante.',
        fr: 'Abonnez-vous directement par QR Code Pix avec validation rapide ou carte bancaire internationale.',
        de: 'Abonnieren Sie direkt per Pix-QR-Code mit schneller Bestätigung oder sofortiger internationaler Kartenzahlung.',
        it: 'Abbonati direttamente tramite codice QR Pix con conferma rapida o carta internazionale immediata.',
        zh: '支持通过国际信用卡（Visa / Mastercard）实时支付开通，亦支持巴西本地 Pix 二维码付款。'
      }),
      actionLabel: translatedAction,
      matched: true
    };
  }

  // If the user is viewing in Portuguese, treat original Portuguese copy as matched (no translation call needed)
  return {
    title: rawTitle,
    message: rawMessage,
    actionLabel: translatedAction,
    matched: lang === 'pt'
  };
}
