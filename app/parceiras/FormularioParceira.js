'use client';

// Formulário de /parceiras. Validação aqui é só pra feedback rápido — quem
// decide de verdade é a API (/api/parceiras/inscrever, lib/parceiras.js);
// por isso as regras ficam duplicadas de forma simples, sem importar
// lib/parceiras.js (que puxa node:crypto e não pode ir pro navegador).
import { useState } from 'react';
import c from './parceiras.module.css';

function normalizarCodigoPreview(bruto) {
  return String(bruto || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
}

const CAMPOS = [
  { nome: 'nome', rotulo: 'Seu nome', tipo: 'text', autoComplete: 'name' },
  { nome: 'instagram', rotulo: '@ do seu Instagram', tipo: 'text', placeholder: '@seuinstagram' },
  { nome: 'seguidores', rotulo: 'Quantos seguidores você tem', tipo: 'number', min: 0 },
  { nome: 'email', rotulo: 'Seu e-mail', tipo: 'email', autoComplete: 'email' },
  { nome: 'pix', rotulo: 'Sua chave Pix', tipo: 'text' },
  { nome: 'codigo', rotulo: 'Código do seu link (curto, sem espaço ou acento)', tipo: 'text', placeholder: 'ex.: seuinstagram' },
];

export default function FormularioParceira({ base, btnClass }) {
  const [valores, setValores] = useState({ nome: '', instagram: '', seguidores: '', email: '', pix: '', codigo: '' });
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [sucesso, setSucesso] = useState(false);

  const mudar = (nome) => (e) => setValores((v) => ({ ...v, [nome]: e.target.value }));

  const enviar = async (e) => {
    e.preventDefault();
    if (!aceite) { setErro('Você precisa aceitar as regras do programa pra continuar.'); return; }
    setErro('');
    setEnviando(true);
    try {
      const res = await fetch('/api/parceiras/inscrever', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...valores, seguidores: Number(valores.seguidores), aceite: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErro(data?.error || 'Não deu pra enviar agora. Tente de novo em alguns minutos.'); return; }
      setSucesso(true);
    } catch {
      setErro('Não deu pra enviar agora. Tente de novo em alguns minutos.');
    } finally {
      setEnviando(false);
    }
  };

  if (sucesso) {
    return (
      <div className={c.sucesso}>
        <p className={c.sucessoTitulo}>Inscrição recebida.</p>
        <p>A gente confere os dados e te manda um e-mail em até alguns dias com o seu link, se der tudo certo.</p>
      </div>
    );
  }

  const codigoPreview = normalizarCodigoPreview(valores.codigo);

  return (
    <form className={c.form} onSubmit={enviar}>
      {CAMPOS.map((campo) => (
        <div key={campo.nome} className={c.campo}>
          <label htmlFor={campo.nome}>{campo.rotulo}</label>
          <input
            id={campo.nome}
            name={campo.nome}
            type={campo.tipo}
            min={campo.min}
            placeholder={campo.placeholder}
            autoComplete={campo.autoComplete}
            value={valores[campo.nome]}
            onChange={mudar(campo.nome)}
            required
          />
          {campo.nome === 'codigo' && codigoPreview && (
            <p className={c.linkPreview}>Seu link: <b>{base}/p/{codigoPreview}</b></p>
          )}
        </div>
      ))}
      <label className={c.aceite}>
        <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} required />
        <span>Li e aceito as regras do programa (acima): não comprar pelo meu próprio link pra contar como venda minha, não prometer resultado nem dinheiro ao divulgar, e que o pagamento da comissão é mensal, por Pix.</span>
      </label>
      {erro && <p className={c.erro}>{erro}</p>}
      <button type="submit" className={btnClass} disabled={enviando} style={{ alignSelf: 'flex-start' }}>
        {enviando ? 'Enviando…' : 'Quero ser parceira'}
      </button>
    </form>
  );
}
