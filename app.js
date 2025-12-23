/*  CONFIGURATION SUPABASE
    Création du client Supabase
    Variables d'environnement (URL + clé publique) */

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://geknckpbggughhlaxdyt.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdla25ja3BiZ2d1Z2hobGF4ZHl0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ0MjM0ODIsImV4cCI6MjA3OTk5OTQ4Mn0.T7hSVQlf9uDoQ3jLuYHT4ZGVHxz_3tENSs5uPMwuHdo";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
console.log("Supabase initialisé !");


/* AUTHENTIFICATION 
   Rôle :
    Afficher un formulaire de connexion / inscription
    Basculer entre les deux modes
    Utiliser supabase.auth.signUp / signInWithPassword
   
    Événements :
     submit du formulaire
     clic sur "toggle" pour changer de mode  */

class AuthComponent extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });

    // état interne du composant
    this.isRegistering = false;  
    this.errorMessage = '';
  }

  connectedCallback() {
    this.render();
  }

  // Change le mode entre (connexion / inscription)
  toggleMode() {
    this.isRegistering = !this.isRegistering;
    this.errorMessage = '';
    this.render();
  }

  // Gère l'envoi du formulaire d'authentification
  async handleAuth(event) {
    event.preventDefault();
    this.errorMessage = '';

    const form = event.target;
    const email = form.email.value;
    const password = form.password.value;

    if (!email || !password) {
      this.errorMessage = "Veuillez entrer un email et un mot de passe.";
      this.render();
      return;
    }

    try {
      if (this.isRegistering) {
        // Création de compte
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        this.errorMessage = "Inscription réussie ! Vérifiez vos emails.";
      } else {
        // Connexion
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        console.log("Connexion réussie.");
      }
    } catch (error) {
      console.error(error);
      this.errorMessage = error.message;
    } finally {
      this.render();
    }
  }

  // Affichage du formulaire (UI)
  render() {
    const title = this.isRegistering ? "Inscription" : "Connexion";
    const submitText = this.isRegistering ? "S'inscrire" : "Se connecter";
    const toggleText = this.isRegistering
      ? "Déjà un compte ? Connectez-vous"
      : "Pas de compte ? Inscrivez-vous";

    this.shadowRoot.innerHTML = `
      <style>
        .auth-card {
          width: 100%;
          max-width: 400px;
          margin: 4rem auto;
          background: white;
          padding: 2rem;
          border-radius: 0.75rem;
          box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1),
                      0 4px 6px -2px rgba(0,0,0,0.05);
        }
        .title {
          text-align: center;
          font-size: 1.4rem;
          font-weight: 700;
          margin-bottom: 1.5rem;
        }
        .input {
          width: 100%;
          padding: 0.75rem;
          margin-bottom: 1rem;
          border: 1px solid #e5e7eb;
          border-radius: 0.5rem;
          font-size: 0.95rem;
        }
        .btn {
          width: 100%;
          padding: 0.75rem;
          background: #2563eb;
          color: white;
          border: none;
          border-radius: 0.5rem;
          cursor: pointer;
          font-weight: 600;
          font-size: 0.95rem;
        }
        .btn:hover {
          background: #1d4ed8;
        }
        .error {
          color: #dc2626;
          text-align: center;
          margin-bottom: 0.75rem;
          font-size: 0.9rem;
        }
        .toggle {
          text-align: center;
          margin-top: 1rem;
          color: #2563eb;
          cursor: pointer;
          font-size: 0.9rem;
        }
      </style>

      <div class="auth-card">
        <h2 class="title">${title}</h2>
        ${this.errorMessage ? `<p class="error">${this.errorMessage}</p>` : ''}

        <form id="auth-form">
          <input class="input" type="email" name="email" placeholder="Email" required>
          <input class="input" type="password" name="password" placeholder="Mot de passe" required>
          <button class="btn" type="submit">${submitText}</button>
        </form>

        <p class="toggle" id="toggle-mode">${toggleText}</p>
      </div>
    `;

    // Gestionnaires d'événements
    this.shadowRoot.getElementById('auth-form')
      .addEventListener('submit', this.handleAuth.bind(this));
    this.shadowRoot.getElementById('toggle-mode')
      .addEventListener('click', this.toggleMode.bind(this));
  }
}
customElements.define('auth-component', AuthComponent);


/*  PROFIL UTILISATEUR (UserProfileEditor)

   Rôle :
    Demander poids / taille / âge
    Enregistrer ou mettre à jour la ligne dans la table "profiles"
    Notifier le parent quand le profil est enregistré
   
    Événements :
    submit du formulaire -> "profile-saved" (CustomEvent) */

class UserProfileEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.errorMessage = '';
  }

  connectedCallback() {
    this.render();
  }

  // Sauvegarde du profil utilisateur dans Supabase
  async handleSave(event) {
    event.preventDefault();
    const form = event.target;

    const weight = parseFloat(form.weight.value);
    const height = parseInt(form.height.value, 10);
    const age = parseInt(form.age.value, 10);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    try {
      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          weight_kg: weight,
          height_cm: height,
          age: age
        });

      if (error) throw error;

      // On prévient le parent (ActivityDashboard) que le profil est prêt
      this.dispatchEvent(new CustomEvent('profile-saved', {
        bubbles: true,
        composed: true
      }));
    } catch (error) {
      console.error(error);
      this.errorMessage = error.message;
      this.render();
    }
  }

  // UI du formulaire de profil
  render() {
    this.shadowRoot.innerHTML = `
      <style>
        .profile-card {
          background: white;
          padding: 2rem;
          border-radius: 0.75rem;
          max-width: 520px;
          margin: 3rem auto;
          box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1),
           0 4px 6px -2px rgba(0,0,0,0.05);
        }
        h2 {
          font-size: 1.3rem;
          font-weight: 700;
          margin-bottom: 0.5rem;
        }
        p {
          font-size: 0.9rem;
          color: #6b7280;
          margin-bottom: 1rem;
        }
        .input-group { margin-bottom: 1rem; }
        label {
          display: block;
          margin-bottom: 0.35rem;
          font-weight: 600;
          font-size: 0.9rem;
        }
        input {
          width: 100%;
          padding: 0.6rem 0.75rem;
          border: 1px solid #e5e7eb;
          border-radius: 0.5rem;
          font-size: 0.95rem;
        }
        .btn {
          width: 100%;
          padding: 0.75rem;
          background: #10b981;
          color: white;
          border: none;
          border-radius: 0.5rem;
          font-weight: 600;
          cursor: pointer;
          margin-top: 0.5rem;
        }
        .btn:hover { background: #059669; }
        .error {
          color: #dc2626;
          margin-bottom: 0.5rem;
          font-size: 0.9rem;
        }
      </style>

      <div class="profile-card">
        <h2>Complétez votre profil</h2>
        <p>Ces informations sont nécessaires pour calculer vos calories brûlées.</p>
        ${this.errorMessage ? `<p class="error">${this.errorMessage}</p>` : ''}

        <form id="profile-form">
          <div class="input-group">
            <label>Poids (kg)</label>
            <input type="number" step="0.1" name="weight" required>
          </div>
          <div class="input-group">
            <label>Taille (cm)</label>
            <input type="number" name="height" required>
          </div>
          <div class="input-group">
            <label>Âge</label>
            <input type="number" name="age" required>
          </div>
          <button class="btn" type="submit">Enregistrer mon profil</button>
        </form>
      </div>
    `;

    this.shadowRoot.getElementById('profile-form')
      .addEventListener('submit', this.handleSave.bind(this));
  }
}
customElements.define('user-profile-editor', UserProfileEditor);


/*  FORMULAIRE D'AJOUT DE SÉANCE (TrainingForm)
   Rôle :
    Permettre d'ajouter une séance d'entraînement
    Calculer les calories brûlées via METS + poids utilisateur
    Insérer la ligne dans la table "trainings"
    Émettre l'événement "training-changed" pour rafraîchir
   
    Données :
    activity_type, duration_min, date, comment, calories */

const METS = {
  musculation: 5,
  cardio: 10,
  yoga: 3,
  natation: 8
};

class TrainingForm extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.render();
  }

  // Envoi du formulaire -> insertion dans Supabase
  async handleSubmit(event) {
    event.preventDefault();

    const form = event.target;
    const activity_type = form.activity_type.value;
    const duration_min = parseInt(form.duration_min.value, 10);
    const date = form.date.value;
    const comment = form.comment.value;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      alert("Vous devez être connecté.");
      return;
    }

    // Récupérer le poids utilisateur
    const { data: profile } = await supabase
      .from('profiles')
      .select('weight_kg')
      .eq('id', user.id)
      .single();

    const weight = profile?.weight_kg || 70; 
    const met = METS[activity_type] || 5;
    const calories = Math.round(met * weight * (duration_min / 60));

    const { error } = await supabase.from('trainings').insert({
      user_id: user.id,
      activity_type,
      duration_min,
      date,
      comment,
      calories
    });

    if (error) {
      console.error(error);
      alert("Erreur lors de l'ajout de la séance.");
      return;
    }

    form.reset();

    // On prévient les autres composants que des données ont changé
    this.dispatchEvent(new CustomEvent('training-changed', {
      bubbles: true,
      composed: true
    }));
  }

  // UI du formulaire de séance
  render() {
    this.shadowRoot.innerHTML = `
      <style>
        .card {
          background: white;
          padding: 1.75rem;
          margin-bottom: 1.5rem;
          border-radius: 0.75rem;
          box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1),
            0 4px 6px -2px rgba(0,0,0,0.05);
        }
        h2 {
          font-size: 1.35rem;
          font-weight: 700;
          margin-bottom: 0.75rem;
        }
        label {
          display:block;
          margin-top: 0.9rem;
          font-weight: 600;
          font-size: 0.9rem;
        }
        select, input, textarea {
          width: 100%;
          padding: 0.6rem 0.75rem;
          margin-top: 0.35rem;
          border-radius: 0.5rem;
          border: 1px solid #e5e7eb;
          font-size: 0.95rem;
          box-sizing: border-box;
        }
        textarea { resize: vertical; }
        button {
          width: 100%;
          margin-top: 1.3rem;
          padding: 0.8rem;
          background: #2563eb;
          border: none;
          color: white;
          font-weight: 600;
          border-radius: 0.5rem;
          cursor: pointer;
        }
        button:hover {
          background: #1d4ed8;
        }
      </style>

      <div class="card">
        <h2>Ajouter une séance</h2>
        <form id="training-form">
          <label>Type d'activité</label>
          <select name="activity_type" required>
            <option value="musculation">Musculation</option>
            <option value="cardio">Cardio</option>
            <option value="yoga">Yoga</option>
            <option value="natation">Natation</option>
          </select>

          <label>Durée (minutes)</label>
          <input type="number" name="duration_min" min="1" required>

          <label>Date</label>
          <input type="date" name="date" required>

          <label>Commentaire (optionnel)</label>
          <textarea name="comment" rows="2"></textarea>

          <button type="submit">Ajouter la séance</button>
        </form>
      </div>
    `;

    this.shadowRoot.getElementById('training-form')
      .addEventListener('submit', this.handleSubmit.bind(this));
  }
}
customElements.define('training-form', TrainingForm);


/* LISTE DES SÉANCES (TrainingList)

   Rôle :
    Afficher les séances de l'utilisateur
    Filtrer par type (Toutes / Musculation / Cardio / ...)
    Permettre la suppression d'une séance
    Rafraîchir les autres composants via "training-changed"
   
    Données :
    this.trainings : tableau des séances
    this.filter : type courant (all / musculation / cardio / ...) */

class TrainingList extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });

    this.trainings = [];
    this.filter = 'all';
  }

  connectedCallback() {
    this.loadTrainings();
  }

  // Récupère les séances depuis la table "trainings"
  async loadTrainings() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('trainings')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: false });

    if (error) {
      console.error("Erreur chargement trainings:", error);
      return;
    }

    this.trainings = data || [];
    this.render();
  }

  // Suppression d'une séance
  async handleDelete(id) {
    if (!confirm("Supprimer cette séance ?")) return;

    const { error } = await supabase
      .from('trainings')
      .delete()
      .eq('id', id);

    if (error) {
      console.error("Erreur suppression:", error);
      alert("Erreur lors de la suppression.");
      return;
    }

    // Notifier que les données ont changé
    this.dispatchEvent(new CustomEvent('training-changed', {
      bubbles: true,
      composed: true
    }));
  }

  // Changement de filtre dans le <select>
  handleFilterChange(event) {
    this.filter = event.target.value;
    this.render();
  }

  // UI du tableau d'historique
  render() {
    const filtered = this.filter === 'all'
      ? this.trainings
      : this.trainings.filter(t => t.activity_type === this.filter);

    this.shadowRoot.innerHTML = `
      <style>
        .card {
          background: white;
          padding: 1.75rem;
          margin-bottom: 1.5rem;
          border-radius: 0.75rem;
          box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1),
                      0 4px 6px -2px rgba(0,0,0,0.05);
        }
        .header-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }
        .title {
          font-size: 1.3rem;
          font-weight: 700;
        }
        .filter-select {
          padding: 0.35rem 0.6rem;
          border-radius: 0.5rem;
          border: 1px solid #e5e7eb;
          font-size: 0.9rem;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.9rem;
        }
        th, td {
          padding: 0.55rem 0.4rem;
          border-bottom: 1px solid #e5e7eb;
          text-align: left;
        }
        th {
          font-weight: 600;
          background: #f9fafb;
        }
        .badge {
          display: inline-block;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
          font-size: 0.75rem;
          font-weight: 600;
          text-transform: capitalize;
        }
        .badge-musculation { background:#dbeafe; color:#1d4ed8; }
        .badge-cardio { background:#fee2e2; color:#b91c1c; }
        .badge-yoga { background:#dcfce7; color:#15803d; }
        .badge-natation { background:#ede9fe; color:#5b21b6; }
        .btn-delete {
          padding: 0.3rem 0.6rem;
          border-radius: 0.4rem;
          border: none;
          background:#ef4444;
          color:white;
          cursor:pointer;
          font-size:0.8rem;
        }
        .empty {
          text-align:center;
          color:#6b7280;
          padding:0.75rem 0;
        }
      </style>

      <div class="card">
        <div class="header-row">
          <h2 class="title">Historique des séances</h2>
          <div>
            <label style="font-size:0.85rem; margin-right:0.25rem;">Filtrer :</label>
            <select class="filter-select" id="filter-select">
              <option value="all">Toutes</option>
              <option value="musculation">Musculation</option>
              <option value="cardio">Cardio</option>
              <option value="yoga">Yoga</option>
              <option value="natation">Natation</option>
            </select>
          </div>
        </div>

        ${
          filtered.length === 0
            ? `<p class="empty">Aucune séance enregistrée pour le moment.</p>`
            : `
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Durée</th>
                <th>Calories</th>
                <th>Date</th>
                <th>Commentaire</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(t => `
                <tr data-id="${t.id}">
                  <td><span class="badge badge-${t.activity_type}">${t.activity_type}</span></td>
                  <td>${t.duration_min} min</td>
                  <td>${t.calories} kcal</td>
                  <td>${t.date}</td>
                  <td>${t.comment || ''}</td>
                  <td><button class="btn-delete">Supprimer</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          `
        }
      </div>
    `;

    // Filtre
    const select = this.shadowRoot.getElementById('filter-select');
    if (select) {
      select.value = this.filter;
      select.addEventListener('change', this.handleFilterChange.bind(this));
    }

    // Boutons de suppression
    this.shadowRoot.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tr = e.target.closest('tr');
        const id = tr.getAttribute('data-id');
        this.handleDelete(id);
      });
    });
  }
}
customElements.define('training-list', TrainingList);


/* RÉSUMÉ DES ACTIVITÉS (ActivitySummary)
   Rôle :
    Calculer les totaux de temps et de calories
    Détail par catégorie (musculation, cardio, yoga, natation)
   
    Données :
    temps total, calories totales
    minutes + calories par type */

class ActivitySummary extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.stats = null;
  }

  connectedCallback() {
    this.loadSummary();
  }

  // Charge toutes les séances et calcule les stats
  async loadSummary() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('trainings')
      .select('*')
      .eq('user_id', user.id);

    if (error) {
      console.error("Erreur summary:", error);
      return;
    }

    const stats = {
      totalMinutes: 0,
      totalCalories: 0,
      perCategory: {
        musculation: { minutes: 0, calories: 0 },
        cardio: { minutes: 0, calories: 0 },
        yoga: { minutes: 0, calories: 0 },
        natation: { minutes: 0, calories: 0 }
      }
    };

    for (const t of data || []) {
      stats.totalMinutes += t.duration_min || 0;
      stats.totalCalories += t.calories || 0;

      const cat = stats.perCategory[t.activity_type];
      if (cat) {
        cat.minutes += t.duration_min || 0;
        cat.calories += t.calories || 0;
      }
    }

    this.stats = stats;
    this.render();
  }

  // UI des cartes de résumé
  render() {
    if (!this.stats) {
      this.shadowRoot.innerHTML = `<p style="padding:1rem; text-align:center;">Chargement du résumé...</p>`;
      return;
    }

    const s = this.stats;
    const cat = s.perCategory;

    const block = obj => `${obj.minutes} min – ${obj.calories} kcal`;

    this.shadowRoot.innerHTML = `
      <style>
        .card {
          background:white;
          padding:1.75rem;
          border-radius:0.75rem;
          box-shadow:0 10px 15px -3px rgba(0,0,0,0.1),
             0 4px 6px -2px rgba(0,0,0,0.05);
          margin-bottom:1.5rem;
        }
        .title {
          font-weight:700;
          margin-bottom:0.5rem;
          font-size:1.2rem;
        }
        .muted {
          font-size:0.85rem;
          color:#6b7280;
          margin-bottom:0.75rem;
        }
        .grid {
          display:grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap:0.75rem;
        }
        .box {
          border-radius:0.75rem;
          background:#f9fafb;
          padding:0.75rem 1rem;
          font-size:0.9rem;
        }
        .box-title {
          font-weight:600;
          margin-bottom:0.2rem;
        }
      </style>

      <div class="card">
        <div class="title">Résumé des activités</div>
        <p class="muted">Ces valeurs seront utilisées pour les graphiques Chart.js.</p>

        <div class="grid">
          <div class="box">
            <div class="box-title">Temps total d'entraînement</div>
            <div>${s.totalMinutes} min</div>
          </div>
          <div class="box">
            <div class="box-title">Calories totales brûlées</div>
            <div>${s.totalCalories} kcal</div>
          </div>
          <div class="box">
            <div class="box-title">Musculation</div>
            <div>${block(cat.musculation)}</div>
          </div>
          <div class="box">
            <div class="box-title">Cardio</div>
            <div>${block(cat.cardio)}</div>
          </div>
          <div class="box">
            <div class="box-title">Yoga</div>
            <div>${block(cat.yoga)}</div>
          </div>
          <div class="box">
            <div class="box-title">Natation</div>
            <div>${block(cat.natation)}</div>
          </div>
        </div>
      </div>
    `;
  }
}
customElements.define('activity-summary', ActivitySummary);


/* GRAPHIQUES CHART.JS (ActivityCharts)
   Rôle :
    Afficher un camembert : répartition du temps par activité
    Afficher une courbe : calories & minutes par jour
   
    Données :
    On lit la table "trainings" pour l'utilisateur courant */

class ActivityCharts extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.pieChart = null;
    this.lineChart = null;
  }

  connectedCallback() {
    this.renderSkeleton();
    this.loadCharts();
  }

  // Récupère les données et prépare les tableaux pour Chart.js
  async loadCharts() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('trainings')
      .select('*')
      .eq('user_id', user.id)
      .order('date', { ascending: true });

    if (error) {
      console.error("Erreur charts:", error);
      return;
    }

    const trainings = data || [];

    // Données pour le camembert
    const categories = ['musculation', 'cardio', 'yoga', 'natation'];
    const pieData = { musculation: 0, cardio: 0, yoga: 0, natation: 0 };

    for (const t of trainings) {
      if (pieData[t.activity_type] !== undefined) {
        pieData[t.activity_type] += t.duration_min || 0;
      }
    }

    const pieLabels = categories;
    const pieValues = categories.map(c => pieData[c]);

    // Données pour la courbe (groupées par date)
    const perDate = {};
    for (const t of trainings) {
      if (!t.date) continue;
      if (!perDate[t.date]) {
        perDate[t.date] = { calories: 0, minutes: 0 };
      }
      perDate[t.date].calories += t.calories || 0;
      perDate[t.date].minutes += t.duration_min || 0;
    }

    const lineLabels = Object.keys(perDate).sort();
    const lineCalories = lineLabels.map(d => perDate[d].calories);
    const lineMinutes = lineLabels.map(d => perDate[d].minutes);

    this.renderCharts(pieLabels, pieValues, lineLabels, lineCalories, lineMinutes);
  }

  // Squelette HTML des deux canvases Chart.js
  renderSkeleton() {
    this.shadowRoot.innerHTML = `
      <style>
        .card {
          background:white;
          padding:1.75rem;
          border-radius:0.75rem;
          box-shadow:0 10px 15px -3px rgba(0,0,0,0.1),
            0 4px 6px -2px rgba(0,0,0,0.05);
          margin-bottom:1.5rem;
        }
        .title {
          font-weight:700;
          margin-bottom:0.5rem;
          font-size:1.2rem;
        }
        .muted {
          font-size:0.85rem;
          color:#6b7280;
          margin-bottom:0.75rem;
        }
        .grid {
          display:grid;
          grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
          gap:1.25rem;
          align-items:flex-start;
        }
        .chart-box { padding:0.5rem; }
        canvas {
          width:100%;
          height:260px;
        }
      </style>

      <div class="card">
        <div class="title">Graphiques d'activité</div>
        <p class="muted">Camembert par catégorie et courbe calories / temps.</p>
        <div class="grid">
          <div class="chart-box">
            <canvas id="pieChart"></canvas>
          </div>
          <div class="chart-box">
            <canvas id="lineChart"></canvas>
          </div>
        </div>
      </div>
    `;
  }

  // Création effective des graphiques Chart.js
  renderCharts(pieLabels, pieValues, lineLabels, lineCalories, lineMinutes) {
    const pieCtx = this.shadowRoot.getElementById('pieChart').getContext('2d');
    const lineCtx = this.shadowRoot.getElementById('lineChart').getContext('2d');

    if (this.pieChart) this.pieChart.destroy();
    if (this.lineChart) this.lineChart.destroy();

    // Camembert
    this.pieChart = new Chart(pieCtx, {
      type: 'pie',
      data: {
        labels: pieLabels,
        datasets: [{
          data: pieValues
        }]
      },
      options: {
        plugins: {
          legend: { position: 'bottom' },
          title: { display: true, text: 'Répartition du temps par activité' }
        }
      }
    });

    // Courbe double axe (calories / minutes)
    this.lineChart = new Chart(lineCtx, {
      type: 'line',
      data: {
        labels: lineLabels,
        datasets: [
          {
            label: 'Calories brûlées',
            data: lineCalories,
            yAxisID: 'y1'
          },
          {
            label: "Temps d'entraînement (min)",
            data: lineMinutes,
            yAxisID: 'y2'
          }
        ]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'bottom' },
          title: { display: true, text: 'Calories & temps par jour' }
        },
        scales: {
          y1: {
            type: 'linear',
            position: 'left',
            title: { display: true, text: 'Calories' }
          },
          y2: {
            type: 'linear',
            position: 'right',
            title: { display: true, text: 'Minutes' },
            grid: { drawOnChartArea: false }
          }
        }
      }
    });
  }
}
customElements.define('activity-charts', ActivityCharts);


/* DASHBOARD PRINCIPAL (ActivityDashboard)
   Rôle :
    Vérifier si l'utilisateur a déjà un profil
    Si non : afficher <user-profile-editor>
    Si oui : afficher toute l'appli (formulaire, historique,
      résumé, graphiques)
    Gérer le bouton "Déconnexion"
    Connecter les événements "training-changed" pour
     rafraîchir la liste, le résumé et les graphiques */

class ActivityDashboard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.profile = null;
    this.loading = true;
  }

  async connectedCallback() {
    await this.fetchProfile();
  }

  // Récupère le profil depuis la table "profiles"
  async fetchProfile() {
    this.loading = true;
    this.render();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error) {
      console.error(error);
    }

    if (data) {
      this.profile = data;
    }

    this.loading = false;
    this.render();
  }

  // Déconnexion Supabase
  async handleLogout() {
    await supabase.auth.signOut();
  }

  // Connecte les événements entre training-form / list / summary / charts
  attachTrainingListeners() {
    const form = this.shadowRoot.querySelector('training-form');
    const list = this.shadowRoot.querySelector('training-list');
    const summary = this.shadowRoot.querySelector('activity-summary');
    const charts = this.shadowRoot.querySelector('activity-charts');

    const refreshAll = () => {
      list && list.loadTrainings();
      summary && summary.loadSummary();
      charts && charts.loadCharts();
    };

    if (form) {
      form.addEventListener('training-changed', refreshAll);
    }
    if (list) {
      list.addEventListener('training-changed', refreshAll);
    }
  }

  // UI globale du tableau de bord
  render() {
    if (this.loading) {
      this.shadowRoot.innerHTML = `<p style="text-align:center; padding:2rem;">Chargement du profil...</p>`;
      return;
    }

    // Si le profil n'existe pas encore, on affiche le formulaire de profil
    if (!this.profile) {
      this.shadowRoot.innerHTML = `<user-profile-editor></user-profile-editor>`;
      const editor = this.shadowRoot.querySelector('user-profile-editor');
      if (editor) {
        editor.addEventListener('profile-saved', () => this.fetchProfile());
      }
      return;
    }

    // Sinon, on affiche le vrai dashboard complet
    this.shadowRoot.innerHTML = `
      <style>
        .dashboard {
          padding: 2rem;
          max-width: 960px;
          margin: 0 auto;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.5rem;
        }
        .user-info {
          font-size: 0.95rem;
          color: #4b5563;
          margin-top: 0.25rem;
        }
        .btn-logout {
          background: #ef4444;
          color: white;
          border: none;
          padding: 0.55rem 1.2rem;
          border-radius: 0.5rem;
          cursor: pointer;
          font-weight: 600;
          font-size: 0.9rem;
        }
        .btn-logout:hover {
          background:#dc2626;
        }
      </style>

      <div class="dashboard">
        <div class="header">
          <div>
            <h1 style="font-size:1.6rem; font-weight:700;">Tableau de bord</h1>
            <p class="user-info">
              Poids : ${this.profile.weight_kg} kg — 
              Taille : ${this.profile.height_cm} cm — 
              Âge : ${this.profile.age} ans
            </p>
          </div>
          <button id="logout" class="btn-logout">Déconnexion</button>
        </div>

        <training-form></training-form>
        <training-list></training-list>
        <activity-summary></activity-summary>
        <activity-charts></activity-charts>
      </div>
    `;

    this.shadowRoot.getElementById('logout')
      .addEventListener('click', this.handleLogout.bind(this));

    this.attachTrainingListeners();
  }
}
customElements.define('activity-dashboard', ActivityDashboard);


/* COMPOSANT RACINE (ActivityDashboardApp)
 
   Rôle :
    Écouter l'état d'authentification Supabase
    Si session -> afficher <activity-dashboard>
    Sinon -> afficher <auth-component> */

class ActivityDashboardApp extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });


    this.isAuthenticated = false;

    // Listener sur les changements d'authentification Supabase
    supabase.auth.onAuthStateChange((event, session) => {
      this.isAuthenticated = !!session;
      this.render();
    });
  }

  connectedCallback() {
    this.render();
  }

  // Choisit quel composant racine afficher
  render() {
    this.shadowRoot.innerHTML = '';

    if (this.isAuthenticated) {
      this.shadowRoot.appendChild(document.createElement('activity-dashboard'));
    } else {
      this.shadowRoot.appendChild(document.createElement('auth-component'));
    }
  }
}
customElements.define('activity-dashboard-app', ActivityDashboardApp);
