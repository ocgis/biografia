# frozen_string_literal: true

module Api
  module V1
    # References API controller
    class ReferencesController < Api::V1::ApiController
      layout false

      load_and_authorize_resource

      def initialize
        super(Reference)
      end

      def list
        search_models =
          if params[:searchModel].nil?
            [Person, Event, Address, Establishment, Thing, EventDate]
          else
            # FIXME: Check that model is allowed for search
            [params[:searchModel].constantize]
          end

        filter = ''
        if params[:q].present?
          filter = params.require(:q)
          filters = filter.split(' ')

          found = []
          search_models.each do |search_model|
            found += search_model.filtered_search(filters)
          end
          objects = found.collect(&:all_attributes)

          params[:ignoreName].nil? ||
            objects.reject! { |object| object[:value] == params[:ignoreName] }
        else
          objects = latest_referenced(search_models.map(&:name))
        end

        object_ids = objects.map { |o| { _type_: o[:_type_], id: o['id'] } }
        result = related(object_ids, limit_attributes: true)

        render json: { result:, filter: }
      end

      def create
        if reference_params.present?
          super
        elsif references_params.present?
          puts references_params.inspect
          references_objects = Reference.create(references_params)
          references = references_objects.map(&:all_attributes)
          render json: { references: }
        else
          render json: { error: 'Object could not be created' }
        end
      end

      def destroy
        reference = Reference.find(params[:id])
        reference.position_in_pictures.destroy_all
        reference.destroy

        render json: { reference: {} }
      end

      protected

      def create_object
        Reference.new(reference_params)
      end

      def find_object_and_update_attrs
        object = Reference.find(params.require(:id))
        object.attributes = reference_params
        object
      end

      private

      def reference_params
        params.fetch(:reference, nil).permit(:name,
                                             :type1,
                                             :id1,
                                             :type2,
                                             :id2,
                                             position_in_pictures_attributes:
                                               %i[x y width height])
      end

      def references_params
        params.fetch(:references, []).map do |param|
          param.permit(:name,
                       :type1,
                       :id1,
                       :type2,
                       :id2,
                       { position_in_pictures_attributes:
                           %i[x y width height] })
        end
      end

      def latest_referenced(search_models)
        found = {}
        references = Reference.order(updated_at: :desc).limit(200)
        references.each do |reference|
          [[reference.type1, reference.id1], [reference.type2, reference.id2]].each do |type, id|
            next unless search_models.include? type

            if found.key?(type)
              next if found[type].include? id

              found[type] = found[type].append(id)
            else
              found[type] = [id]
            end
          end
        end
        raw_objects = []
        found.each do |type, ids|
          raw_objects += type.constantize.find(ids)
        end
        raw_objects.map(&:limited_attributes)
      end
    end
  end
end
