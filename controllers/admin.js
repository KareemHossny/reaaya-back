const supabase = require('../config/supabase');

// Helper: map DB row to API shape (camelCase + _id)
function mapUser(row) {
  if (!row) return null;
  return {
    _id: row.id,
    name: row.name,
    email: row.email,
    age: row.age,
    role: row.role,
    authProvider: row.auth_provider,
    profileImage: row.profile_image,
    profileImagePublicId: row.profile_image_public_id,
    specialization: row.specialization_id,
    experienceYears: row.experience_years,
    phone: row.phone,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapAppointment(row) {
  if (!row) return null;
  return {
    _id: row.id,
    patient: row.patient_id,
    doctor: row.doctor_id,
    specialization: row.specialization_id,
    age: row.age,
    date: row.date,
    time: row.time,
    status: row.status,
    prescription: row.prescription,
    notes: row.notes,
    cancelledBy: row.cancelled_by,
    cancellationReason: row.cancellation_reason,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const getUsers = async (req, res) => {
  try {
    const { data: users, error } = await supabase
      .from('users')
      .select('*')
      .neq('id', req.user._id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const mappedUsers = await Promise.all((users || []).map(async (u) => {
      const user = mapUser(u);
      if (user.specialization) {
        const { data: spec } = await supabase
          .from('specializations')
          .select('id, name')
          .eq('id', user.specialization)
          .maybeSingle();
        if (spec) {
          user.specialization = { _id: spec.id, name: spec.name };
        }
      }
      return user;
    }));

    res.json(mappedUsers);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    const { id } = req.params;

    if (!['patient', 'doctor', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'دور غير صحيح' });
    }

    const updateData = { role };
    if (role === 'patient') {
      updateData.specialization_id = null;
    }

    const { data, error } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    if (!data) {
      return res.status(404).json({ message: 'المستخدم غير موجود' });
    }

    res.json({ message: 'تم تحديث دور المستخدم بنجاح', user: mapUser(data) });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const createSpecialization = async (req, res) => {
  try {
    const { name, description } = req.body;

    const { data, error } = await supabase
      .from('specializations')
      .insert({
        name,
        description,
        created_by: req.user._id
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({ message: 'هذا التخصص مسجل مسبقًا' });
      }
      throw error;
    }

    res.status(201).json({
      _id: data.id,
      name: data.name,
      description: data.description,
      image: data.image,
      imagePublicId: data.image_public_id,
      createdBy: data.created_by,
      isActive: data.is_active,
      createdAt: data.created_at,
      updatedAt: data.updated_at
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const getStats = async (req, res) => {
  try {
    const { count: totalPatients } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'patient');

    const { count: totalDoctors } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'doctor');

    const { count: totalAppointments } = await supabase
      .from('appointments')
      .select('id', { count: 'exact', head: true });

    const { count: totalSpecializations } = await supabase
      .from('specializations')
      .select('id', { count: 'exact', head: true });

    const { data: recent, error } = await supabase
      .from('appointments')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);

    if (error) throw error;

    // Populate patient, doctor, specialization for recent appointments
    const recentAppointments = await Promise.all((recent || []).map(async (a) => {
      const app = mapAppointment(a);

      const { data: pat } = await supabase
        .from('users')
        .select('id, name, email')
        .eq('id', a.patient_id)
        .maybeSingle();
      app.patient = pat ? { _id: pat.id, name: pat.name, email: pat.email } : null;

      const { data: doc } = await supabase
        .from('users')
        .select('id, name, email')
        .eq('id', a.doctor_id)
        .maybeSingle();
      app.doctor = doc ? { _id: doc.id, name: doc.name, email: doc.email } : null;

      const { data: spec } = await supabase
        .from('specializations')
        .select('id, name')
        .eq('id', a.specialization_id)
        .maybeSingle();
      app.specialization = spec ? { _id: spec.id, name: spec.name } : null;

      return app;
    }));

    res.json({
      totalPatients: totalPatients || 0,
      totalDoctors: totalDoctors || 0,
      totalAppointments: totalAppointments || 0,
      totalSpecializations: totalSpecializations || 0,
      recentAppointments
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

module.exports = { getUsers, updateUserRole, createSpecialization, getStats };
